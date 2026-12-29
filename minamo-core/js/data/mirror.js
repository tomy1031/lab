// js/data/mirror.js — ポーズの データを 左右に ひっくり返す（計算だけ。three を 使わない）
const mv = (v) => (typeof v[0] === 'string' ? [v[0].replace(/[LR]$/, (c) => (c === 'L' ? 'R' : 'L')), -v[1], v[2], v[3]] : [-v[0], v[1], v[2]]);
const ml = (l) => { const o = { ...l }; for (const k of ['a', 'k', 'f', 'n', 'w', 'e']) if (o[k]) o[k] = mv(o[k]); return o; };
const mb = (b) => b && [b[0], -b[1], -b[2]];
export const mirror = (p) => ({ ...p, hp: mv(p.hp), hr: mb(p.hr) || [0, 0, 0], bk: mb(p.bk) || [0, 0, 0], nk: mb(p.nk) || [0, 0, 0], lL: ml(p.lR), lR: ml(p.lL), aL: ml(p.aR), aR: ml(p.aL) });
