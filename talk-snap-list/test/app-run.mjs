// Runs the whole app once, the way a person would, on the pretend phone with a pretend Google. arg: en | ja
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { phone, nap, until } from './env.mjs';
import { scene } from '../js/demo.js';
import { WORDS } from '../js/i18n.js';

const lang = process.argv[2] || 'en', ios = process.argv[3] === 'ios', t = WORDS[lang];
const OUT = process.env.OUT || '/tmp/mimi-out'; fs.mkdirSync(OUT, { recursive: true });
const P = phone(ios ? { ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 Version/26.2 Mobile/15E148 Safari/604.1' } : {});
const snap = (name) => fs.writeFileSync(`${OUT}/${lang}-${name}.html`, P.html());
const SAY = lang === 'ja'
  ? { clip: ['いちごのヘアクリップ', 'ピンクで小さいパールがついてて', '、3つあります。'], mug: '青いマグカップ', plate: '猫のお皿', two: ['青いマグカップ、取っ手が大きい、2個。', 'あと猫のお皿、ちょっと小さめ。'], f: ['取っ手が大きい', 'ちょっと小さめ'], no: 'ちがう、4まい。', candle: 'バニラのキャンドル', cf: 'クッキーのにおいがする', loose: 'これはまだよくわからないやつ' }
  : { clip: ['strawberry hair clip', 'pink with little pearls on it', ', there’s three of them'], mug: 'blue mug', plate: 'cat plate', two: ['Blue mug with a big handle, two. ', 'And a cat plate, kinda small.'], f: ['big handle', 'kinda small'], no: 'No wait, four.', candle: 'vanilla candle', cf: 'smells like cookies', loose: 'this one I am not sure about' };

// ---- pretend Google ----
const google = { asked: [], lines: [], modelsOk: true };
globalThis.fetch = async (url, o) => { google.asked.push(url); const good = o.headers['x-goog-api-key'] === 'good-key-123'; return { ok: good, status: good ? 200 : 400, json: async () => ({ models: ['gemini-4-live', 'gemini-live-1', 'gemini-3.8-live'].map((m) => ({ name: `models/${m}`, supportedGenerationMethods: ['bidiGenerateContent'] })) }) }; };
globalThis.WebSocket = class {
  constructor(url) { this.url = url; this.readyState = 0; this.sound = 0; this.pictures = 0; this.answers = []; google.lines.push(this); setTimeout(() => { if (google.down) { this.readyState = 3; this.onclose?.({ code: 1006, reason: '' }); return; } this.readyState = 1; this.onopen?.(); }, 5); }
  send(s) {
    assert.equal(this.readyState, 1); const m = JSON.parse(s);
    if (m.setup) { this.setup = m.setup; setTimeout(() => { if (google.refuse?.(this)) return; this.tell({ setupComplete: {} }); this.tell({ sessionResumptionUpdate: { resumable: true, newHandle: `h${google.lines.length}` } }); }, 5); }
    if (m.realtimeInput?.audio) this.sound++; if (m.realtimeInput?.video) { this.pictures++; assert.equal(m.realtimeInput.video.mimeType, 'image/jpeg'); } if (m.realtimeInput?.audioStreamEnd) this.rested = true;
    if (m.toolResponse) this.answers.push(...m.toolResponse.functionResponses);
  }
  tell(m) { if (this.readyState === 1) this.onmessage?.({ data: new TextEncoder().encode(JSON.stringify(m)).buffer }); }
  close(code) { this.readyState = 3; this.closedByApp = true; setTimeout(() => this.onclose?.({ code: code || 1000, reason: '' }), 1); }
  drop() { this.readyState = 3; this.onclose?.({ code: 1006, reason: '' }); }
};
const G = () => google.lines.at(-1);

// ---- pretend microphone and camera ----
let mic = null, asked = null, tracks = [];
globalThis.AudioContext = class { state = 'running'; currentTime = 0; destination = {}; sampleRate = 48000; audioWorklet = { addModule: async (u) => assert.ok(fs.existsSync(new URL(u))) }; createMediaStreamSource() { return { connect() {}, disconnect() {} }; } async resume() {} async close() { mic = null; } createOscillator() { return { frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (x) => x, start() {}, stop() {} }; } createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (x) => x }; } createBuffer(c, n) { return { duration: n / 24000, getChannelData: () => new Float32Array(n) }; } createBufferSource() { return { connect() {}, start() {}, stop() {} }; } };
globalThis.AudioWorkletNode = class { constructor() { this.port = {}; mic = this.port; } connect() {} disconnect() {} };
const cam = createCanvas(1920, 1440), cg = cam.getContext('2d'); let showing = []; const draw = () => scene(cg, 1920, 1440, showing); draw();
let refuseCamera = true;
P.nav.mediaDevices = { getUserMedia: async (c) => { asked = c; if (refuseCamera) throw Object.assign(new Error('no'), { name: 'NotAllowedError' }); const s = P.stream(cam); tracks = s.getTracks(); return s; } };
let loud = 0.001; const hum = setInterval(() => mic?.onmessage?.({ data: { buf: new Int16Array(1600).buffer, level: loud } }), 25); // four times faster than life
const talk = async (bits, ms = 320) => { loud = 0.12; await nap(80); for (const b of bits) { G().tell({ serverContent: { inputTranscription: { text: b } } }); await nap(ms); } loud = 0.001; await nap(260); };
const call = (...calls) => G().tell({ toolCall: { functionCalls: calls.map(([name, args], i) => ({ id: `c${Math.random()}${i}`, name, args })) } });
const over = () => G().tell({ serverContent: { turnComplete: true } });
const tags = () => [...P.d.querySelectorAll('.list > li')].map((li) => ({ name: li.querySelector('b').textContent, qty: li.querySelector('.num').textContent, features: [...li.querySelectorAll('.txt li')].map((x) => x.textContent), photo: !!li.querySelector('.pic img') }));
const colour = async (src) => { const im = await loadImage(Buffer.from(src.split(',')[1], 'base64')), c = createCanvas(9, 9), g = c.getContext('2d'); g.drawImage(im, im.width * 0.35, im.height * 0.35, im.width * 0.3, im.height * 0.3, 0, 0, 9, 9); const d = g.getImageData(0, 0, 9, 9).data; let r = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; b += d[i + 2]; } return r > b ? 'warm' : 'blue'; };

// ======== first meeting ========
await import('../js/main.js');
await until(() => P.d.querySelector('.first'), 3000, 'first page');
assert.ok(P.byText(WORDS.en.go), 'starts in English');
if (lang === 'ja') { P.press('日本語'); assert.equal(P.d.documentElement.lang, 'ja'); }
snap('01-hi'); P.press(t.go);
if (ios) { assert.ok(P.shown().includes(t.home2)); snap('02-home'); P.press(t.skip); }
snap('03-key');
const input = P.d.querySelector('.key input'); input.value = 'bad'; P.press(t.keyGo); await until(() => P.d.querySelector('.oops').textContent === t.badKey);
input.value = ' good-key-\n123 '; P.press(t.keyGo); await until(() => !P.d.querySelector('.first'));
assert.equal(localStorage.getItem('mimi-list.key'), 'good-key-123'); assert.ok(P.nav.persisted); assert.ok(google.asked.every((u) => !u.includes('key=')));
snap('04-empty');
P.press(t.excel); assert.ok(P.shown().includes(t.emptyExcel)); P.press(t.ok);

// the spoken language is its own switch
P.press(t.settings); if (lang === 'ja') { P.press(P.d.querySelectorAll('.win .pair')[1].children[1]); } assert.equal(JSON.parse(localStorage.getItem('mimi-list.settings') || '{"talk":"en"}').talk, lang);
assert.deepEqual([...P.d.querySelectorAll('.pick button')].map((b) => b.querySelector('em')?.textContent), [undefined, t.free, t.paid, t.older]); snap('05-settings'); P.press(t.close);

// ======== start ========
P.press(t.start); assert.ok(P.shown().includes(t.askT)); snap('06-ask'); P.press(t.ok);
await until(() => P.shown().includes(t.blockedT)); P.press(t.ok); refuseCamera = false;
showing = ['clip']; draw(); P.press(t.start);
await until(() => P.shown().includes(t.listening), 4000, 'listening');
assert.equal(asked.video.facingMode.ideal, 'environment'); assert.ok(asked.audio.echoCancellation);
assert.equal(G().setup.model, 'models/gemini-4-live'); assert.deepEqual(G().setup.inputAudioTranscription.languageCodes, [lang === 'ja' ? 'ja-JP' : 'en-US']);
snap('07-listening'); await nap(700);

// one thing, its words and its number
await talk(SAY.clip); snap('08-words');
call(['add_item', { name: SAY.clip[0], features: [SAY.clip[1]], quantity: 3 }]); over();
await until(() => tags()[0]?.photo, 4000, 'photo');
assert.deepEqual(tags(), [{ name: SAY.clip[0], qty: '×3', features: [SAY.clip[1]], photo: true }]);
assert.ok(G().pictures >= 1); assert.equal(G().answers[0].response.result, 'saved'); assert.ok(G().answers[0].response.say.includes(SAY.clip[0]) && /3/.test(G().answers[0].response.say));

// Mimi hears herself: nothing is added twice
call(['add_item', { name: SAY.clip[0], features: [], quantity: 1 }]); await until(() => G().answers.length === 2); assert.equal(tags().length, 1); assert.equal(tags()[0].qty, '×3');
await nap(1200);

// two in one breath, the camera moves from one to the other
showing = ['mug']; draw(); loud = 0.12; await nap(120); G().tell({ serverContent: { inputTranscription: { text: SAY.two[0] } } }); await nap(1300);
showing = ['clip']; draw(); G().tell({ serverContent: { inputTranscription: { text: SAY.two[1] } } }); await nap(1500); loud = 0.001; await nap(250);
call(['add_item', { name: SAY.mug, features: [SAY.f[0]], quantity: 2 }], ['add_item', { name: SAY.plate, features: [SAY.f[1]], quantity: 1 }]); over();
await until(() => tags().length === 3 && tags().every((x) => x.photo), 4000, 'three photos');
assert.deepEqual(tags().map((x) => [x.name, x.qty]), [[SAY.plate, '×1'], [SAY.mug, '×2'], [SAY.clip[0], '×3']]);
const thumbs = [...P.d.querySelectorAll('.pic img')].map((i) => i.src);
assert.deepEqual([await colour(thumbs[0]), await colour(thumbs[1])], ['warm', 'blue'], 'each thing has its own moment');

// "no, four"
const id = G().answers.at(-1).response.item_id;
await talk([SAY.no]); call(['change_item', { item_id: id, quantity: 4 }]); over(); await until(() => tags()[0].qty === '×4'); assert.equal(tags().length, 3);
snap('09-list');

// the line drops in the middle of a sentence
showing = ['candle']; draw(); loud = 0.12; await nap(150); const before = google.lines.length; G().drop();
await until(() => google.lines.length > before && G().setup && G().sound > 4, 5000, 'sent again'); assert.equal(G().setup.sessionResumption.handle, `h${before}`);
await talk([SAY.candle, lang === 'ja' ? `、${SAY.cf}` : `, ${SAY.cf}`]); call(['add_item', { name: SAY.candle, features: [SAY.cf] }]); over(); await until(() => tags().length === 4 && tags()[0].photo);

// words Gemini left out are offered, not lost
await nap(900); await talk([SAY.loose]); over(); await until(() => P.byText(t.looseAdd), 4000, 'offer'); snap('10-loose'); P.press(t.looseAdd); await until(() => tags().length === 5); assert.equal(tags()[0].name, SAY.loose);

// ======== fixing by hand; the microphone rests meanwhile ========
P.press(P.d.querySelector('.list .tag')); await nap(60); assert.ok(G().rested); const s0 = G().sound; loud = 0.12; await nap(200); assert.equal(G().sound, s0); loud = 0.001;
const win = P.d.querySelector('.win.item'); assert.ok(win.querySelectorAll('.better button').length > 1); assert.ok(win.querySelector('.quote').textContent.includes(SAY.loose));
P.type(win.querySelector('input[type=text]'), 'Mystery <b>thing</b>'); P.press(t.plus); P.press(t.plus); P.type(win.querySelector('textarea'), 'soft\n\n round '); snap('11-item');
await until(() => P.byText(t.rephoto)); P.press(t.rephoto); await nap(30); P.press(t.snap); await until(() => P.byText(t.rephoto), 4000); P.press(t.done);
assert.deepEqual({ ...tags()[0] }, { name: 'Mystery <b>thing</b>', qty: '×3', features: ['soft', 'round'], photo: true }); assert.equal(P.d.querySelectorAll('.list b b').length, 0);
await nap(80); assert.ok(G().sound > s0, 'listens again');
// delete and undo
P.press(P.d.querySelector('.list .tag')); P.press(t.del); await until(() => tags().length === 4); P.press(t.undo); await until(() => tags().length === 5); P.press(P.d.querySelector('.list .tag')); P.press(t.del); await until(() => tags().length === 4);

// switching the spoken language on the way
P.press(WORDS[lang].talkIn); await until(() => G().setup?.inputAudioTranscription.languageCodes[0] === (lang === 'ja' ? 'en-US' : 'ja-JP')); await until(() => P.byText(WORDS[lang === 'ja' ? 'en' : 'ja'].talkIn)); P.press(WORDS[lang === 'ja' ? 'en' : 'ja'].talkIn);
await until(() => G().setup?.inputAudioTranscription.languageCodes[0] === (lang === 'ja' ? 'ja-JP' : 'en-US'));
// a paid version on a free key: back to the free one, and says so
google.refuse = (L) => { if (L.setup.model !== 'models/gemini-live-1') return false; L.readyState = 3; L.onclose({ code: 1008, reason: 'models/gemini-live-1 is not available on the free tier' }); return true; };
P.press(t.settings); P.press([...P.d.querySelectorAll('.pick button')].find((b) => b.textContent.includes('Gemini Live 1'))); P.press(t.close); await until(() => G().setup?.model === 'models/gemini-4-live' && P.shown().includes(t.swapped('Gemini Live 1', 'Gemini 4 Live')), 4000, 'swapped'); assert.equal(JSON.parse(localStorage.getItem('mimi-list.settings')).model, 'auto');

P.press(t.stop); assert.ok(tracks.every((x) => x.readyState === 'ended'), 'camera and microphone are off'); assert.equal(mic, null); await nap(30); snap('12-rest');
const last = google.lines.length; await nap(400); assert.equal(google.lines.length, last, 'no line left open');

// ======== Excel ========
P.press(t.excel); await until(() => P.byText(t.download), 5000); snap('13-excel'); P.press(t.download);
const x = P.downloads.at(-1); assert.match(x.name, /^Mimi-List-\d{4}-\d\d-\d\d\.xlsx$/); fs.writeFileSync(`${OUT}/app-${lang}.xlsx`, Buffer.from(await x.blob.arrayBuffer()));
const rows = JSON.parse(execFileSync('python3', ['-I', '-c', `
import json,sys,openpyxl,io
from PIL import Image
ws=openpyxl.load_workbook(sys.argv[1]).active
im={}
for i in ws._images:
    p=Image.open(io.BytesIO(i._data())).convert('RGB'); w,h=p.size; r,g,b=p.crop((int(w*.35),int(h*.35),int(w*.65),int(h*.65))).resize((1,1)).getpixel((0,0)); im[i.anchor._from.row]='warm' if r>b else 'blue'
print(json.dumps([[c.value for c in r]+[im.get(r[0].row-1)] for r in ws.iter_rows()]))`, `${OUT}/app-${lang}.xlsx`], { encoding: 'utf8' }));
assert.deepEqual(rows, [[t.xlsx.no, t.xlsx.photo, t.xlsx.name, t.xlsx.features, t.xlsx.qty, null], [1, null, SAY.clip[0], SAY.clip[1], 3, 'warm'], [2, null, SAY.mug, SAY.f[0], 2, 'blue'], [3, null, SAY.plate, SAY.f[1], 4, 'warm'], [4, null, SAY.candle, SAY.cf, 1, 'warm']]);

// ======== backup, new list, bring it back ========
const was = tags(), pics = [...P.d.querySelectorAll('.pic img')].map((i) => i.src);
P.press(t.backup); snap('14-box'); P.press(P.d.querySelectorAll('.row')[2]); snap('15-new'); P.press(t.newSave); await until(() => P.byText(t.download)); P.press(t.download); await until(() => P.byText(t.newNow)); assert.equal(tags().length, 4, 'nothing is cleared before she says so'); P.press(t.newNow); await until(() => tags().length === 0);
const b = P.downloads.at(-1); assert.match(b.name, /^Mimi-List-backup-.*\.mimilist$/); assert.ok(!Buffer.from(await b.blob.arrayBuffer()).includes('good-key'));
P.press(t.undo); await until(() => tags().length === 4); assert.deepEqual(tags(), was);
P.press(t.backup); P.press(P.d.querySelectorAll('.row')[2]); P.press(t.newClear); await until(() => tags().length === 0);
P.press(t.backup); P.pick(P.d.querySelector('.win input[type=file]'), new File([b.blob], b.name)); await until(() => tags().length === 4 && P.shown().includes(t.back(4))); assert.deepEqual(tags(), was); assert.deepEqual([...P.d.querySelectorAll('.pic img')].map((i) => i.src), pics);
P.press(t.byHand); await nap(40); P.type(P.d.querySelector('.win.item input[type=text]'), 'extra'); P.press(t.done); await until(() => tags().length === 5);
P.press(t.byHand); await nap(40); P.press(t.done); await until(() => tags().length === 5); // opened by mistake: leaves nothing behind
P.press(t.backup); P.pick(P.d.querySelector('.win input[type=file]'), new File([b.blob], b.name)); await until(() => P.byText(t.openSwap)); snap('16-open'); P.press(t.openSwap); await until(() => tags().length === 4); P.press(t.undo); await until(() => tags().length === 5);
P.press(t.backup); P.pick(P.d.querySelector('.win input[type=file]'), new File(['junk'], 'x.txt')); await until(() => P.shown().includes(t.notBackup)); P.press(t.ok); assert.equal(tags().length, 5);

// ======== used-up limit, no internet, falling asleep ========
google.refuse = (L) => { L.readyState = 3; L.onclose({ code: 1011, reason: 'You exceeded your current quota' }); return true; };
P.press(t.start); await until(() => P.shown().includes(t.limit)); P.press(t.ok); google.refuse = null;
const real = Date.now; P.press(t.start); await until(() => P.shown().includes(t.listening)); let skip = 0; Date.now = () => real() + skip; skip = 200000; await until(() => P.shown().includes(t.asleep), 3000); snap('17-asleep'); P.press(t.ok); Date.now = real;
await nap(50); clearInterval(hum);
assert.deepEqual(P.errors, []);
console.log(`ok ${lang}${ios ? ' ios' : ''}: ${google.lines.length} lines, ${tags().length} things`);
process.exit(0);
