// tools/audio/balance.mjs — sets the faders. Every track of every tune is played alone (plain sums of samples, no Web Audio), its loudness is measured
// (K-weighted, gated), and the fader is set so that it stands where it should in the band: `lu` in songs.js, or the place its part usually has.
// Writes js/engine/audio/mix.js. Also lists long melody notes that rub against the chord.   node tools/audio/balance.mjs [--check]
import fs from 'node:fs';
const D = new URL('../../js/engine/audio/', import.meta.url).href;
const { SONGS } = await import(D + 'songs.js'), { compile } = await import(D + 'score.js'), { render } = await import(D + 'render.js'), { INSTRUMENTS } = await import(D + 'instruments.js'), { Sig, mtof } = await import(D + 'dsp.js');
const DRUM = { kick: -4, kickSoft: -5, kickBig: -3.5, snare: -7, snareBig: -6, brush: -10, rim: -12, clap: -10, hat: -14, hatOpen: -14, crash: -10, ride: -15, swell: -12, shaker: -15, tamb: -14, sleigh: -15, triangle: -18, cowbell: -15, wood: -12, woodHi: -12, conga: -8, congaHi: -9, bongo: -11, skor: -5, skorMid: -8, skorSlap: -10, ching: -15, chap: -14, gong: -8 };
const SR = 22050, cache = new Map(), out = {}, zone = (I, m) => I.z.reduce((a, z) => (Math.abs(z - m) < Math.abs(a - m) ? z : a), I.z[0]);
const sample = (k) => { if (!cache.has(k)) cache.set(k, render(k)); return cache.get(k); };
const kind = (song, name) => { for (const p of Object.values(song.parts)) { const s = p[name]; if (s && s[0] !== '=') return s[0] === '$' ? 'bass' : s[0] === '#' ? 'fig' : s[0] === '@' ? 'chord' : 'mel'; } return 'mel'; };
function lufs(L, R) { // gated loudness of a track (both sides)
  const [s, q] = [L, R].map((x) => new Sig(0, SR, x).filt('hsh', 1682, 0.707, 4).hp(38, 0.5).d), w = Math.round(0.4 * SR), h = w >> 2, b = [];
  for (let i = 0; i + w <= s.length; i += h) { let e = 0; for (let j = i; j < i + w; j++) e += s[j] * s[j] + q[j] * q[j]; const l = -0.69 + 10 * Math.log10(e / w + 1e-12); if (l > -70) b.push(l); }
  const mean = (v) => 10 * Math.log10(v.reduce((a, l) => a + 10 ** (l / 10), 0) / (v.length || 1)); const m = mean(b); return mean(b.filter((l) => l > m - 10));
}
for (const [id, song] of Object.entries(SONGS)) {
  const S = compile(song, id), spb = 60 / S.bpm, n = Math.ceil((S.length * spb + 3) * SR), row = out[id] = {}, info = [], all = [new Float32Array(n), new Float32Array(n)], calm = [new Float32Array(n), new Float32Array(n)];
  S.tracks.forEach((T, k) => {
    const list = S.notes.filter((o) => o.k === k); if (!list.length) return; const x = new Float32Array(n), y = new Float32Array(n), I = INSTRUMENTS[T.inst];
    for (const o of list) {
      const m = I.fixed ? 60 : o.m + S.key, z = I.fixed ? 60 : zone(I, m), r = sample(`i:${T.inst}:${z}`), rate = 2 ** ((m - z) / 12) * r.sr / SR, c = r.ch, s0 = Math.round(o.t * spb * SR), hold = Math.round(o.d * spb * SR), len = Math.min(I.loop ? hold + 2000 : (c[0].length - 2) / rate | 0, n - s0), a = r.loop && r.loop[0] * r.sr, b = r.loop && r.loop[1] * r.sr;
      for (let i = 0; i < len; i++) { let p = i * rate; if (r.loop && p >= b) p = a + (p - b) % (b - a); const j = p | 0, g = !I.fixed && i > hold && I.rel < 0.2 ? Math.exp(-(i - hold) / SR / I.rel * 3) : 1; if (g < 0.003) break; x[s0 + i] += c[0][j] * o.v * g; y[s0 + i] += (c[1] || c[0])[j] * o.v * g; }
    }
    const want = T.lu ?? (T.drum || DRUM[T.name] !== undefined ? DRUM[T.name] ?? -10 : { bass: -2.5, fig: -10, chord: ['strings', 'choir', 'pad'].includes(T.inst) ? -11 : -8.5, mel: 0 }[kind(song, T.name)]), have = lufs(x, y), f = 10 ** ((-20 + want - have) / 20), quiet = S.loop > 0 ? Math.round(S.loop * spb * SR) : 0;
    if (!T.layer) for (let i = 0; i < n; i++) { all[0][i] += x[i] * f; all[1][i] += y[i] * f; } if (T.calm) for (let i = 0; i < quiet; i++) { calm[0][i] += x[i] * f; calm[1][i] += y[i] * f; }
    row[T.name] = Math.round(10 ** ((-20 + want - have) / 20) * 1000) / 1000; info.push(`${T.name} ${want} ${row[T.name]}`);
  });
  // the quiet band of the introduction stands 4 dB under the whole one
  if (S.loop > 0) { row.calm = Math.round(Math.min(4, 10 ** ((lufs(...all) - 4 - lufs(...calm)) / 20)) * 100) / 100; info.push(`calm × ${row.calm}`); }
  if (process.argv.includes('--list')) console.log(id.padEnd(11), info.join(' · '));
  // rubs: a held melody note a semitone above a chord note, or a major third against a minor chord
  const rub = []; for (const o of S.notes) { const T = S.tracks[o.k]; if (T.drum || o.d < 0.95 || kind(song, T.name) !== 'mel') continue; const c = S.chords.filter((c) => c.t <= o.t + 1e-6).pop(), pc = o.m % 12; if (!c.pcs.includes(pc) && c.pcs.some((p) => (pc - p + 12) % 12 === 1)) rub.push(`${T.name}@${(o.t / S.beats + 1).toFixed(2)} ${['c', 'c#', 'd', 'eb', 'e', 'f', 'f#', 'g', 'g#', 'a', 'bb', 'b'][pc]}/${c.name}`); }
  if (rub.length) console.log('   rubs:', rub.join('  '));
}
const text = `// engine/audio/mix.js — the faders of every tune, set by tools/audio/balance.mjs (measured, not guessed). Do not edit: change lu in songs.js and run it again.\nexport const MIX = {\n${Object.entries(out).map(([k, v]) => `  ${k}: { ${Object.entries(v).map(([a, b]) => `${a}: ${b}`).join(', ')} },`).join('\n')}\n};\n`;
if (!process.argv.includes('--check')) fs.writeFileSync(new URL('mix.js', D), text);
