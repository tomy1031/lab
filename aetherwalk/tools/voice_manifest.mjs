#!/usr/bin/env node
// tools/voice_manifest.mjs — Extract all voiced WINDWALKER v4 dialogue (6 Memories + 16 NPCs, JA & EN)
// into the manifest format consumed by tomy1031/nexmax-academy's Gemini Live voice workflow.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Visually & tonally matched Gemini Live voice cast for all 17 characters
const CAST = {
  narrator: { voice: 'Schedar',       ja: '壮大なファンタジーRPGの語り部として、静かで温かく余韻のある落ち着いた声で語ってください。', en: 'Speak as the timeless, warm narrator of a classic Studio Ghibli-inspired RPG. Unhurried, evocative, heartfelt.' },
  mina:   { voice: 'Aoede',         ja: '主人公の幼なじみ・ミナとして、澄んだ声で優しく芯を込めて自然に語ってください。', en: 'Speak as Mina, the hero\'s warm, brave childhood friend in a classic RPG. Natural, heartfelt, clear.' },
  aria:   { voice: 'Aoede',         ja: '主人公の幼なじみ・ミナとして、澄んだ声で優しく芯を込めて自然に語ってください。', en: 'Speak as Mina, the hero\'s warm, brave childhood friend and healer in a classic RPG. Natural, heartfelt, clear.' },
  shadow: { voice: 'Orus',          ja: '影の王として、叫ばず氷のように冷たく低く響く絶対的な威圧感でゆっくり話してください。', en: 'Speak as the Shadow King: deep, resonant, chillingly calm and unhurried absolute authority—never shouting.' },
  leon:   { voice: 'Zubenelgenubi', ja: '冒険者ギルド長レオンとして、頼もしく温かみのある力強い男性の声で話してください。', en: 'Speak as Leon, the dependable and encouraging Master of the Adventurers\' Guild. Strong, warm male voice.' },
  marco:  { voice: 'Achird',        ja: '町の道具・武器屋マルコとして、明るく気さくな商人男性の声で親しみやすく話してください。', en: 'Speak as Marco, a cheerful and welcoming town item & gear shopkeeper. Friendly, lively male voice.' },
  towa:   { voice: 'Laomedeia',     ja: 'ミナの妹トワとして、明るく真っ直ぐな若い女性の声で自然に話してください。', en: 'Speak as Towa, Mina\'s warm and earnest younger sister. Bright, clear, encouraging young woman.' },
  gando:  { voice: 'Charon',        ja: '老鍛冶屋ガンド爺として、渋く温かみのある年配男性の声で頼もしく話してください。', en: 'Speak as Old Gando, a gruff yet warm-hearted elderly town blacksmith.' },
  hana:   { voice: 'Kore',          ja: '宿屋の女将ハナとして、優しく包容力のある落ち着いた女性の声で話してください。', en: 'Speak as Hana, a warm and motherly town innkeeper.' },
  kuro:   { voice: 'Orus',          ja: '町の衛兵隊長クロとして、頼もしく落ち着いた低い男性の声で話してください。', en: 'Speak as Kuro, a dependable, calm captain of the town guard with a low voice.' },
  lina:   { voice: 'Leda',          ja: '薬草屋のリナとして、明るく優しい女性の声で親しみやすく話してください。', en: 'Speak as Lina, a cheerful and kind town herbalist.' },
  mio:    { voice: 'Autonoe',       ja: '元気いっぱいの町の女の子ミオとして、無邪気で可愛らしく話してください。', en: 'Speak as Mio, an energetic and playful young town girl.' },
  sora:   { voice: 'Puck',          ja: '好奇心旺盛な町の男の子ソラとして、明るく元気に話してください。', en: 'Speak as Sora, a lively and curious young town boy.' },
  sera:   { voice: 'Sulafat',       ja: 'キノハの町の魔法学者セラとして、知的で穏やかな女性の声で話してください。', en: 'Speak as Sera, a calm and knowledgeable scholar at the forest Guild branch.' },
  ren:    { voice: 'Iapetus',       ja: '森の弓使いレンとして、クールで頼れる青年男性の声で話してください。', en: 'Speak as Ren, a cool-headed young forest ranger and outfitter.' },
  ruka:   { voice: 'Alnilam',       ja: '大市場の商人頭ルカとして、快活で豪快な男性の声で話してください。', en: 'Speak as Ruka, a spirited and friendly market town chief merchant.' },
  doran:  { voice: 'Schedar',       ja: '町の長老ドランとして、重厚で落ち着いた温かい年配男性の語り口で話してください。', en: 'Speak as Elder Doran, a wise and gentle town elder.' },
  zaji:   { voice: 'Sadachbia',     ja: '峡谷ガイドのザジとして、エネルギッシュで気さくな男性の声で話してください。', en: 'Speak as Zaji, an upbeat and adventurous canyon mountaineer.' },
  yukime: { voice: 'Erinome',       ja: '北の砦の司令官ユキメとして、知的で凛とした澄んだ女性の声で話してください。', en: 'Speak as Yukime, a calm, resolute commander of the northern snow bastion.' },
  toto:   { voice: 'Umbriel',       ja: 'ミナト町の港番トトとして、のんびり温かみのある年配男性の声で話してください。', en: 'Speak as Toto, a relaxed, warm old harbormaster by the lake pier.' },
};

// Pre-emptive Japanese pronunciation polish so Gemini Live never misreads numbers/abbreviations/kanji
function polishJaSpeech(s) {
  return String(s)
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

// Targeted pronunciation fixes verified by listening to clips individually
const SPEECH_OVERRIDES = {
  'ww/ja/v4_marco_first_0':  'いらっしゃい！ みどりのまちの道具・武器屋マルコだよ。元気になって本当によかった！',
  'ww/ja/v4_gando_shield_0': 'いい盾を持ってるな。そこの木人で、盾のはじき返し（パリィ）を練習していくか？',
  'ww/ja/v4_kuro_first_0':   '久しぶりだな！ みどりのまちのえいへい隊長クロだ。町の中は俺たちが守っているから、魔物は一切入ってこないぞ。',
  'ww/ja/v4_yukime_first_0': 'シロユキのとりでまちまでよく登ってこられましたね。北の砦の司令官ユキメです。',
  'ww/ja/v4_ruka_first_0':   'アカネの宿場町へようこそ！ 大市場のしょうにんがしらルカだ。ここまで来られたとは頼もしいな！',
};

const hashOf = (voice, text, style) =>
  crypto.createHash('sha1').update(`${voice}\0${text}\0${style}`).digest('hex').slice(0, 10);

export async function buildWindwalkerManifest() {
  const { NPC_DEFS } = await import(path.join(ROOT, 'js/game/npcs.data.js'));
  const { PROLOGUE_ACTS } = await import(path.join(ROOT, 'js/game/prologue.data.js'));
  const memSrc = fs.readFileSync(path.join(ROOT, 'js/game/memories.js'), 'utf8');
  const memMatch = memSrc.match(/export const MEMORIES = (\[[\s\S]*?\n\]);/);
  if (!memMatch) throw new Error('Could not parse MEMORIES array');
  const MEMORIES = Function(`"use strict"; return (${memMatch[1]});`)();

  const lines = [];
  const pushLine = (lang, voiceId, who, displayText, customSpeech = null, customStyle = null) => {
    const c = CAST[who] || CAST.towa;
    const style = customStyle || (lang === 'en' ? c.en : c.ja);
    const id = `ww/${lang}/${voiceId}`;
    const text = customSpeech || SPEECH_OVERRIDES[id] || (lang === 'ja' ? polishJaSpeech(displayText) : displayText);
    lines.push({ id, who, voice: c.voice, text, displayText, style, hash: hashOf(c.voice, text, style) });
  };

  // Dedicated 6-Space VR Opening Prologue voices (20 JA + 20 EN = 40 lines!)
  for (const act of PROLOGUE_ACTS) {
    for (const b of act.beats) {
      pushLine('ja', b.id, b.speaker, b.ja, b.jaSpeech || polishJaSpeech(b.ja), b.voiceNoteJa || null);
      pushLine('en', b.id, b.speaker, b.en, b.en, b.voiceNoteEn || null);
    }
  }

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
