// tests/chart-bot.mjs — extra, never fails: the game's own perfect player (js/game/bot.js) plays generated charts
// through WeaponKinematics + GameSession at 72 Hz and the result is printed. Proof of playability from outside the
// generator.   node tests/chart-bot.mjs [analysis.json | demo[:seed]] [easy,hard,…] [blade+blade,staff+staff,…]
import { readFileSync, existsSync } from 'node:fs';
import { generateChart } from '../js/chart/generate.js';
import { makeSong } from './chart-synth.mjs';
import { LOADOUT_PRESETS, loadoutKey } from '../js/core/weapons.js';

let game;
try {
  game = { ...(await import('../js/game/bot.js')), ...(await import('../js/game/session.js')), ...(await import('../js/game/kinematics.js')), ...(await import('../js/game/scoring.js')) };
} catch (e) { console.log(`info bot run skipped: ${String(e.message).split('\n')[0]}`); process.exit(0); }
const src = process.argv[2] || (existsSync(new URL('../songs/wf-ignition.analysis.json', import.meta.url)) ? new URL('../songs/wf-ignition.analysis.json', import.meta.url) : 'demo');
const analysis = String(src).startsWith('demo') ? makeSong(String(src).split(':')[1] || 1) : JSON.parse(readFileSync(src, 'utf8'));
const diffs = (process.argv[3] || 'easy,normal,hard,expert').split(',');
const loadouts = process.argv[4] ? process.argv[4].split(',').map((k) => ({ left: k.split('+')[0], right: k.split('+')[1] || k.split('+')[0] })) : LOADOUT_PRESETS.map((p) => ({ left: p.left, right: p.right }));
console.log(`bot through generated charts · ${String(src).split('/').pop()} · ${analysis.duration.toFixed(0)} s`);
console.log('difficulty loadout             notes  perf great good  bad miss  beads      walls mines  percent rank  maxScore==game  s');
for (const difficulty of diffs) for (const loadout of loadouts) {
  const t0 = performance.now();
  try {
    const chart = generateChart(analysis, { difficulty, loadout, seed: 1 });
    const session = new game.GameSession({ chart, eyeHeight: 1.6, noFail: true });
    const kin = new game.WeaponKinematics();
    kin.setLoadout(chart.loadout);
    const bot = new game.Bot({ chart, eyeHeight: 1.6 });
    let walls = 0, mines = 0;
    const reasons = {};
    session.on('wall', (e) => { if (e.inside) walls++; });
    session.on('bad', (e) => { reasons[e.reason] = (reasons[e.reason] || 0) + 1; if (e.reason === 'mine') mines++; });
    const dt = 1 / 72;
    for (let t = -1.5; t < chart.duration + 3 && session.state === 'running'; t += dt) { bot.update(t, dt); kin.update(dt, bot.hands, {}); session.update(t, dt, kin, bot.head); }
    const r = session.results(), c = r.counts, p = (v, n) => String(v).padStart(n);
    console.log(`${difficulty.padEnd(10)} ${loadoutKey(chart.loadout).padEnd(18)} ${p(chart.notes.length, 6)} ${p(c.perfect, 5)} ${p(c.great, 5)} ${p(c.good, 4)} ${p(c.bad, 4)} ${p(c.miss, 4)}  ${p(r.beads, 4)}/${p(r.beadsTotal, 4)} ${p(walls, 5)} ${p(mines, 5)}  ${(100 * r.percent).toFixed(1).padStart(6)} ${r.rank.padEnd(4)}  ${game.maxScoreOf(chart) === chart.stats.maxScore ? 'yes' : 'NO '}           ${((performance.now() - t0) / 1000).toFixed(1)}${Object.keys(reasons).length ? '  bad: ' + JSON.stringify(reasons) : ''}`);
  } catch (e) { console.log(`${difficulty.padEnd(10)} ${loadoutKey(loadout).padEnd(18)} error: ${String(e.stack).split('\n').slice(0, 2).join(' ')}`); }
}
