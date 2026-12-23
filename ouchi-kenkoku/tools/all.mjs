// tools/all.mjs — ぜんぶの 試験。たがいに 関係ない ので 3 本ずつ 同時に 動かす。 npm test [画像の 出力先]
import { spawn } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), Q = ['room', 'play', 'ai', 'mr', 'depth', 'offline'], out = process.argv[2] ? [process.argv[2]] : []; let bad = 0;
const run = (n) => new Promise((r) => { let s = ''; const p = spawn(process.execPath, [path.join(here, n + '.mjs'), ...out], { timeout: 120000 }); p.stdout.on('data', (d) => (s += d)); p.stderr.on('data', (d) => (s += d)); p.on('close', (c) => { console.log(`── ${n} ${c ? 'BAD' : 'ok'}\n${s.trim()}`); if (c) bad++; r(); }); });
const work = async () => { while (Q.length) await run(Q.shift()); }; await Promise.all([work(), work(), work()]); console.log(bad ? `${bad} 本 だめ` : 'ぜんぶ ok'); process.exit(bad ? 1 : 0);
