// The line to Gemini, against a pretend server on a real WebSocket that behaves badly on purpose.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocketServer } from 'ws';
import { LiveLink, closeReason, makeSetup } from '../js/live.js';
import { TOOLS } from '../js/brain.js';
import { checkKey, choices, tryOrder, pickLive } from '../js/models.js';
import { windows } from '../js/session.js';
import { bestShot, clearness } from '../js/camera.js';
import { VoiceGate } from '../js/audio.js';

const nap = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 6000) { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) throw new Error(`waited too long: ${fn}`); await nap(10); } }

async function server(behave) {
  const wss = new WebSocketServer({ port: 0 });
  await new Promise((r) => wss.on('listening', r));
  const S = { lines: [], close: () => { for (const c of wss.clients) c.terminate(); wss.close(); } };
  wss.on('connection', (ws) => {
    const L = { ws, got: [], sound: [], tell: (m) => ws.send(Buffer.from(JSON.stringify(m))), n: S.lines.length };
    S.lines.push(L);
    ws.on('message', (d) => { const m = JSON.parse(d); L.got.push(m); if (m.realtimeInput?.audio) L.sound.push(m.realtimeInput.audio.data); if (m.setup) { L.setup = m.setup; behave(L, S); } });
    ws.on('close', () => { L.closed = true; });
  });
  S.WS = class extends WebSocket { constructor() { super(`ws://127.0.0.1:${wss.address().port}`); } };
  return S;
}
function link(S, over = {}) {
  const log = { states: [], heard: [], calls: [], turns: 0 };
  const l = new LiveLink({ key: 'k', models: ['a', 'b'], lang: 'en', instruction: () => 'hi', tools: TOOLS, WebSocketImpl: S.WS, ...over }, {
    state: (n, i) => log.states.push([n, i]), heard: (t) => log.heard.push(t), said() {}, audio() {}, stopAudio() {}, calls: (c) => log.calls.push(...c), turn: () => log.turns++,
  });
  l.open();
  return { l, log, names: () => log.states.map((s) => s[0]) };
}
const ok = (L) => L.tell({ setupComplete: {} });

test('opens, hears, and gets calls', async () => {
  const S = await server(ok), { l, log } = link(S);
  await until(() => l.ready);
  const s = S.lines[0].setup;
  assert.equal(s.model, 'models/a'); assert.deepEqual(s.generationConfig.responseModalities, ['AUDIO']);
  assert.ok(s.contextWindowCompression && s.sessionResumption); assert.equal(s.tools[0].functionDeclarations.length, 5); assert.ok(s.tools[0].functionDeclarations.every((t) => t.behavior === 'BLOCKING')); assert.equal(s.realtimeInputConfig.activityHandling, 'NO_INTERRUPTION');
  S.lines[0].tell({ serverContent: { inputTranscription: { text: 'a mug' } } });
  S.lines[0].tell({ toolCall: { functionCalls: [{ id: '1', name: 'add_item', args: {} }] } });
  S.lines[0].tell({ serverContent: { turnComplete: true } });
  await until(() => log.turns === 1);
  assert.deepEqual(log.heard, ['a mug']); assert.equal(log.calls[0].id, '1');
  l.end(); S.close();
});

test('the line drops in the middle of a sentence: everything she said is sent again, once', async () => {
  const S = await server((L) => { ok(L); if (!L.n) L.tell({ sessionResumptionUpdate: { resumable: true, newHandle: 'h1' } }); }), { l, names } = link(S);
  await until(() => l.ready && l.handle === 'h1');
  for (let i = 0; i < 20; i++) l.sound(`quiet${i}`, false);
  for (let i = 0; i < 10; i++) l.sound(`talk${i}`, true);
  await until(() => S.lines[0].sound.length === 30);
  S.lines[0].ws.terminate();
  await until(() => !l.ready);
  for (let i = 10; i < 15; i++) l.sound(`talk${i}`, true);
  await until(() => S.lines[1]?.sound.length >= 15);
  assert.equal(S.lines[1].setup.sessionResumption.handle, 'h1');
  const again = S.lines[1].sound.filter((s) => s.startsWith('talk'));
  assert.deepEqual(again, Array.from({ length: 15 }, (_, i) => `talk${i}`));
  assert.ok(S.lines[1].sound.length <= 19);
  assert.ok(names().includes('again'));
  // written down: after another drop nothing old is sent
  l.sound('hush', false); l.settled();
  S.lines[1].ws.terminate();
  await until(() => S.lines[2] && l.ready);
  await nap(60); assert.equal(S.lines[2].sound.length, 0);
  l.end(); S.close();
});

test('Google closes the connection after 10 minutes: moves over between two products', async () => {
  const S = await server((L) => { ok(L); L.tell({ sessionResumptionUpdate: { resumable: true, newHandle: `h${L.n}` } }); }), { l } = link(S);
  await until(() => l.ready && l.handle);
  l.sound('t', true);
  S.lines[0].tell({ goAway: { timeLeft: '20s' } });
  await nap(400); assert.equal(S.lines.length, 1, 'not while she is talking');
  l.sound('t', false); l.settled();
  await until(() => S.lines.length === 2 && l.ready);
  assert.equal(S.lines[1].setup.sessionResumption.handle, 'h0');
  l.end(); S.close();
});

test('a version that is not there or refuses newer options', async () => {
  const S = await server((L) => { if (L.setup.model === 'models/a') L.ws.close(1008, 'models/a is not found for API version v1beta'); else if (L.setup.inputAudioTranscription.languageCodes) L.ws.close(1007, 'Invalid JSON payload received. Unknown name "languageCodes"'); else ok(L); });
  const { l, log } = link(S);
  await until(() => l.ready);
  assert.equal(log.states.at(-1)[1].model, 'b'); assert.deepEqual(log.states.find((s) => s[1]?.lost)[1], { lost: 'a', why: 'noModel' });
  l.end(); S.close();
});

test('wrong key and used-up limit stop at once, with the reason', async () => {
  for (const [code, text, want] of [[1007, 'API key not valid. Please pass a valid API key.', 'badKey'], [1011, 'You exceeded your current quota, please check your plan and billing details.', 'limit']]) {
    const S = await server((L) => L.ws.close(code, text)), { log } = link(S);
    await until(() => log.states.at(-1)[0] === 'off');
    assert.equal(log.states.at(-1)[1].reason, want); assert.equal(S.lines.length, 1); S.close();
  }
  assert.equal(closeReason({ code: 1006, reason: '' }), 'network');
});

test('Google hangs up without a reason it gave before: tries with fewer options', async () => {
  const S = await server((L) => { if (L.setup.tools[0].functionDeclarations[0].behavior) L.ws.close(1011, 'Internal error encountered.'); else ok(L); }), { l } = link(S);
  await until(() => l.ready); assert.equal(l.level, 1); assert.equal(S.lines.length, 3); assert.ok(l.note('APP: hello')); await until(() => S.lines[2].got.at(-1).realtimeInput?.text === 'APP: hello'); l.end(); S.close();
});

test('an old talk that cannot be continued: starts a new one', async () => {
  const S = await server((L) => { if (L.setup.sessionResumption?.handle) L.ws.close(1007, 'Session resumption handle expired'); else { ok(L); L.tell({ sessionResumptionUpdate: { resumable: true, newHandle: 'old' } }); } }), { l } = link(S);
  await until(() => l.ready && l.handle); S.lines[0].ws.terminate();
  await until(() => S.lines.length === 3 && l.ready);
  l.end(); S.close();
});

test('versions: only what the key reaches, never a paid one by itself, new ones appear', async () => {
  const page = [{ models: [{ name: 'models/gemini-4-live', supportedGenerationMethods: ['bidiGenerateContent'] }, { name: 'models/gemini-4-flash', supportedGenerationMethods: ['generateContent'] }], nextPageToken: 'n' }, { models: [{ name: 'models/gemini-5-live', displayName: 'Gemini 5 Live', supportedGenerationMethods: ['bidiGenerateContent'] }, { name: 'models/gemini-4-live-translate', supportedGenerationMethods: ['bidiGenerateContent'] }] }];
  let n = 0; const seen = [];
  const r = await checkKey('K', async (u, o) => { seen.push([u, o.headers['x-goog-api-key']]); return { ok: true, status: 200, json: async () => page[n++] }; });
  assert.deepEqual(choices(r.models).map((m) => [m.id, m.tag]), [['gemini-4-live', 'free'], ['gemini-5-live', 'new']]);
  assert.ok(seen.every(([u, k]) => !u.includes('K&') && k === 'K'));
  assert.ok(!tryOrder('auto').includes('gemini-live-1')); assert.equal(tryOrder('gemini-live-1')[0], 'gemini-live-1');
  assert.deepEqual(await checkKey('x', async () => ({ ok: false, status: 400 })), { ok: false, reason: 'badKey' });
  assert.deepEqual(await checkKey('x', async () => { throw new Error(); }), { ok: false, reason: 'network' });
  assert.deepEqual(pickLive([]), []);
});

test('two products in one breath get a moment each', () => {
  const [a, b] = windows(['blue mug', 'cat plate'], 'Blue mug with a big handle, two. And a cat plate, kinda small.', 0, 6000);
  assert.ok(a[0] === 0 && a[1] > 2500 && a[1] < 4500 && b[0] === a[1] && b[1] === 6000);
  const [c, d] = windows(['zzz', 'qqq'], 'something else', 0, 1000); assert.deepEqual([c, d], [[0, 460], [460, 1000]]);
  const [e, f] = windows(['青いマグカップ', '猫のお皿'], '青いマグカップ、2個。あと猫のお皿、ちょっと小さめ', 0, 5000); assert.ok(e[1] < f[1] && f[0] > 1500);
});

test('a still, clear picture beats a moving or soft one', () => {
  const w = 60, h = 50, sharp = Uint8Array.from({ length: w * h }, (_, i) => ((((i % w) >> 2) + ((i / w) >> 2)) % 2) * 200), soft = sharp.map((_, i) => 100 + 40 * Math.sin((i % w) / 9));
  assert.ok(clearness(sharp, w, h, sharp) > clearness(soft, w, h, soft)); assert.ok(clearness(sharp, w, h, sharp) > clearness(sharp, w, h, sharp.map((v) => 200 - v)));
  const shots = [{ t: 100, score: 9 }, { t: 500, score: 50 }, { t: 900, score: 48 }, { t: 5000, score: 99 }];
  assert.equal(bestShot(shots, 0, 1000).t, 900); assert.equal(bestShot(shots, 1500, 2000).t, 900); assert.equal(bestShot([], 0, 1), null);
});

test('talking is told from a noisy room', () => {
  const g = new VoiceGate(); for (let i = 0; i < 60; i++) assert.equal(g.feed(0.006 + 0.002 * Math.sin(i)), false);
  g.feed(0.09); assert.equal(g.feed(0.09), true); for (let i = 0; i < 9; i++) g.feed(0.006); assert.equal(g.on, false);
});

test('setup: language follows the switch', () => {
  assert.deepEqual(makeSetup({ model: 'x', lang: 'ja', instruction: '', tools: [] }).inputAudioTranscription, { languageCodes: ['ja-JP'] });
  assert.equal(makeSetup({ model: 'x', lang: 'en', instruction: '', tools: [], level: 3 }).sessionResumption, undefined);
});
