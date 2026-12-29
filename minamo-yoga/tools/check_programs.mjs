// node tools/check_programs.mjs [-v] — すべての パターン × 時間 × すすめ方 × 中心 × 日英 を 組み立てて、えらんだ 時間との ずれを 見る。
// 声の ない ことば、ない ポーズ、5% を 超える ずれが あれば 失敗に する。-v で 入った ポーズも 出す。
import fs from 'node:fs';
const here = new URL('..', import.meta.url), { PATTERNS, BLOCKS, compose } = await import(new URL('js/data/programs.js', here)), { LINES } = await import(new URL('js/data/lines.js', here));
const src = fs.readFileSync(new URL('js/data/poses.js', here), 'utf8'), voice = JSON.parse(fs.readFileSync(new URL('audio/voice/index.json', here), 'utf8')), v = process.argv.includes('-v');
const plain = new Set(src.match(/export const POSES = \{([^}]*)\}/)[1].split(',').map((x) => x.split(':')[0].trim())), sides = src.match(/\nconst R = \{([^}]*)\}/)[1].split(',').map((x) => x.split(':')[0].trim()); for (const s of sides) { plain.add(s + 'R'); plain.add(s + 'L'); }
const bad = new Set(), rows = [];
for (const lang of ['ja', 'en']) for (const P of PATTERNS) for (const m of P.mins) for (const mode of P.sets.length ? ['more', 'long'] : ['more']) for (let set = 0; set < Math.max(1, P.sets.length); set++) {
  const c = compose({ pattern: P.id, minutes: m, mode, set }, (id) => { if (!LINES[id]) { bad.add('台本に ない: ' + id); return 1; } const x = voice[`${lang}/${id}`]; if (!x) { bad.add('声が ない: ' + lang + '/' + id); return 3; } return x.seconds; }, lang);
  for (const p of c.parts) for (const b of p.beats) for (const n of [b.p, b.pi, b.po].flat()) if (n && !plain.has(n)) bad.add('ポーズが ない: ' + n);
  const e = c.sec / 60 - m; rows.push([Math.abs(e) / m, `${lang} ${P.id} ${m}分 ${mode} ${set}: ${(c.sec / 60).toFixed(1)}分`]); if (v && lang === 'ja') console.log(`${P.id.padEnd(8)}${String(m).padStart(3)} ${mode} ${set}  ${(c.sec / 60).toFixed(1)}  ${c.on.map((x) => BLOCKS[x].name[0]).join('・')}${c.parts.some((p) => p.round) ? '（二周目あり）' : ''}`);
}
rows.sort((a, b) => b[0] - a[0]); console.log(`${rows.length} 通り。いちばん 大きい ずれ: ${(rows[0][0] * 100).toFixed(1)}%（${rows[0][1]}）`); for (const b of bad) console.log(b); if (bad.size || rows[0][0] > .05) process.exit(1);
