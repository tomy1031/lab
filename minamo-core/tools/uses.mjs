// tools/uses.mjs — それぞれの アプリが つかう 声と 音楽を 数え上げる（build_apps.mjs と テストが つかう）
import { GENRES, PRACTICE, BLOCKS, WORDS, compose } from '../js/data/programs.js'; import { LINES } from '../js/data/lines.js'; import { NATURE } from '../js/audio.js';
const ids = (b, o) => { for (const x of [b.s, ...Object.values(b.at || {}), ...Object.values(b.out || {}), ...(b.h1 ? ['z32'] : []), ...(b.cue ? ['in1', 'in2', 'out1', 'out2'] : [])]) if (x) o.add(x); };
export function linesOf(id) {
  const G = GENRES.find((g) => g.id === id), o = new Set([G.hello, 'prep', 'setup', 'pause', 't06']), dur = (x) => LINES[x][0].length * .17 + .8;
  for (const P of G.patterns) {
    for (const w of [P.hello, ...(P.seq.length ? P.words || WORDS : [])]) o.add(w);
    const on = P.seq.length ? [null, ...P.seq.map((x) => [x]), ...P.seq.slice(1).map((x, i) => [P.seq[i], x])] : [null];
    for (const minutes of P.mins) for (const mode of ['more', 'long']) for (const stars of [true, false]) { for (let set = 0; set < Math.max(1, P.sets.length); set++) for (const p of compose({ pattern: P.id, minutes, mode, set, stars }, dur).parts) for (const b of p.beats) ids(b, o); for (const L of on) if (L) for (const p of compose({ pattern: P.id, minutes, mode, set: 0, on: L, stars }, dur).parts) for (const b of p.beats) ids(b, o); }
    for (const x of P.seq) for (const first of [true, false]) for (const n of [2, 3, 4, 6, 8, 12, 16]) for (const b of BLOCKS[x].make({ first, word: () => 'good' }, n)) ids(b, o);
  }
  for (const p of PRACTICE) if (p.g === id) for (const s of p.say || []) o.add(s);
  return new Set([...o].filter((x) => LINES[x]));
}
export function musicOf(id) {
  const G = GENRES.find((g) => g.id === id), o = new Set(['lobby', 'kalimba']); for (const P of G.patterns) for (const m of typeof P.music === 'string' ? [P.music] : Object.values(P.music)) o.add(m);
  for (const k in NATURE) if (G.place === 'lake' ? !k.includes('-') : k.startsWith(G.place + '-')) for (const n in NATURE[k]) if (n !== 'waves') o.add(n); return [...o].sort();
}
