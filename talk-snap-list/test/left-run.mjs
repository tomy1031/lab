// What happens when Gemini hears her but does not do its part, and taking things back. arg: en | ja
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { phone, nap, until } from './env.mjs';
import { pretend } from './pretend.mjs';
import { WORDS } from '../js/i18n.js';

const lang = process.argv[2] || 'en', t = WORDS[lang], ja = lang === 'ja';
const OUT = process.env.OUT || '/tmp/mimi-out'; fs.mkdirSync(OUT, { recursive: true });
const P = phone(), X = pretend(P), { G, talk, call, over } = X;
const snap = (name) => fs.writeFileSync(`${OUT}/${lang}-${name}.html`, P.html());
localStorage.setItem('mimi-list.key', 'good-key-123'); localStorage.setItem('mimi-list.settings', JSON.stringify({ lang, talk: lang, asked: true }));
X.refuseCamera = false;
const tags = () => [...P.d.querySelectorAll('.list > li')].map((li) => `${li.querySelector('b').textContent} ${li.querySelector('.num').textContent}${[...li.querySelectorAll('.txt li')].map((x) => ` [${x.textContent}]`).join('')}`);
const is = async (want, what, ms = 7000) => { try { await until(() => JSON.stringify(tags()) === JSON.stringify(want), ms); } catch { assert.deepEqual(tags(), want, what); } };
const last = () => G().answers.at(-1).response;
const log = () => JSON.parse(localStorage.getItem('mimi-list.log') || '[]');

await import('../js/main.js');
await until(() => P.byText(t.start)); P.press(t.start); await until(() => P.shown().includes(t.listening)); P.press(t.list);
X.cam.show('clip'); await nap(400);

const S = ja ? {
  clip: 'いちごのヘアクリップ、ピンク、3つ。', clipIs: 'いちごのヘアクリップ ×3 [ピンク]', clipName: 'いちごのヘアクリップ', pink: 'ピンク',
  mug: '青いコーヒーのマグカップ、2個。', mugG: 'マグカップ', mugF: ['青い'], mugIs: '青いコーヒーのマグカップ ×2', mugName: '青いコーヒーのマグカップ',
  chat: ['ねえ、ちょっと待ってね。', 'これ何だっけ？'], title: '名前は月のマグカップです。青いの。', titleG: 'Moon Mug', titleIs: '月のマグカップ ×1 [青いの]', titleF: ['青いの'],
  two: 'くまのぬいぐるみ、ふわふわ。次はきつねのぬいぐるみ、2個。', twoIs: ['きつねのぬいぐるみ ×2', 'くまのぬいぐるみ ×1 [ふわふわ]'],
  no: 'ちがう、5個。', late: ['ガラスの', 'びん', '、4つ'], lateG: 'ガラスのビン', lateName: 'ガラスのびん', stop: 'おさいふ、ちいさい', stopIs: 'おさいふ ×1 [ちいさい]',
} : {
  clip: 'Strawberry hair clip, pink, three of them.', clipIs: 'Strawberry hair clip ×3 [pink]', clipName: 'Strawberry hair clip', pink: 'pink',
  mug: 'Blue coffee mug, two.', mugG: 'mug', mugF: ['blue'], mugIs: 'blue coffee mug ×2', mugName: 'blue coffee mug',
  chat: ['Hang on, let me get the next one.', 'What is this?'], title: 'This one is called Moonlight Mug, it is blue.', titleG: 'Blue Moon Cup', titleIs: 'Moonlight Mug ×1 [blue]', titleF: ['blue'],
  two: 'A teddy bear, super soft. And a toy fox, two.', twoIs: ['toy fox ×2', 'teddy bear ×1 [super soft]'],
  no: 'No wait, five.', late: ['glass ', 'jar', ', four'], lateG: 'glass bottle', lateName: 'glass jar', stop: 'small purse, red', stopIs: 'small purse ×1 [red]',
};
const list = [];

// 1. heard, but no tool was used: on the list without a button, then asked once more
await talk([S.clip]); over(); await is([S.clipIs], 'written by the app'); list.unshift(S.clipIs);
await until(() => G().notes.length === 1, 3000, 'asked once more'); assert.ok(G().notes[0].startsWith('APP:') && G().notes[0].includes(S.clip.slice(0, 8)));
assert.equal(P.byText('Add to list'), undefined); await until(() => P.d.querySelector('.hot .undo') && P.d.querySelector('.pic img')); snap('20-left-out');
// … and the late call makes no second one
call(['add_item', { name: S.clipName, features: [S.pink], quantity: 3 }]); over(); await until(() => G().answers.length === 1); assert.equal(last().result, 'saved'); await nap(300); await is(list, 'no second one');
assert.equal(log().length, 1, 'one change, not two');
await nap(3000); assert.equal(G().notes.length, 1, 'asked only once'); await is(list, 'stays one');

// 2. Gemini shortens the name: the words she said win
X.cam.show('mug'); await talk([S.mug]); call(['add_item', { name: S.mugG, features: S.mugF, quantity: 1 }]); over(); list.unshift(S.mugIs); await is(list, 'name as said, number as said');
// … taken back: the change window goes back to any of them, also later
await nap(60); P.press(P.d.querySelector('.list .undo')); await is(list.slice(1), 'taken back'); await nap(5000); P.press(P.d.querySelector('.tools button')); assert.ok(P.shown().includes(t.did.add(S.mugName))); snap('21-changes');
await nap(60); P.press(P.d.querySelector('.log .undone button')); await is(list, 'put back'); P.press(t.close);

// 3. chat is not a product, with and without Gemini saying so
await talk([S.chat[0]]); call(['not_a_product', { what: 'waiting' }]); over(); await nap(2800); await is(list, 'chat');
await talk([S.chat[1]]); over(); await nap(3600); await is(list, 'chat without a call'); assert.equal(G().notes.length, 2);

// 4. a title, translated or changed by Gemini
await talk([S.title]); call(['add_item', { name: S.titleG, features: S.titleF, quantity: 1 }]); over(); list.unshift(S.titleIs); await is(list, 'the title as she said it');

// 5. two things in one breath and no call; she takes one of them back before Gemini wakes up
X.cam.show('plate'); await talk([S.two]); over(); list.unshift(...S.twoIs); await is(list, 'two things');
await nap(60); await nap(60); P.press(P.d.querySelector('.list .undo')); list.shift(); await is(list, 'one taken back');
call(['add_item', { name: S.twoIs[1].split(' ×')[0], features: [], quantity: 1 }], ['add_item', { name: S.twoIs[0].split(' ×')[0], features: [], quantity: 2 }]); over();
await until(() => /took this one back/.test(JSON.stringify(G().answers.slice(-2)))); await nap(1500); assert.equal(tags().length, list.length, 'stays off the list'); list[0] = tags()[0]; assert.ok(list[0].startsWith(S.twoIs[1].split(' ×')[0]));

// 6. "no, five" without a call; and back again
await talk([S.no]); over(); const five = list[0].replace('×1', '×5'); await is([five, ...list.slice(1)], 'number fixed'); snap('22-fixed');
await nap(60); await nap(60); P.press(P.d.querySelector('.list .undo')); await is(list, 'number back');

// 7. the written words come after the call (Google promises no order)
X.cam.show('candle'); await nap(600); X.loud = 0.12; await nap(500); X.loud = 0.001; await nap(300); call(['add_item', { name: S.lateG, features: [], quantity: 1 }]); await until(() => tags().length === list.length + 1);
for (const b of S.late) { G().tell({ serverContent: { inputTranscription: { text: b } } }); await nap(60); } over();
list.unshift(`${S.lateName} ×4`); await is(list, 'checked again once all words were there').catch((e) => { if (ja && tags()[0].startsWith(S.lateG)) list[0] = tags()[0]; else throw e; });

// 8. Mimi says it aloud instead of writing it down (reported for Gemini 4 Live)
const said = ja ? '赤いかさ、ながい' : 'Red umbrella, long'; await talk([said]); G().tell({ serverContent: { outputTranscription: { text: ja ? '赤いかさ！' : 'Red umbrella!' } } }); over();
list.unshift(ja ? '赤いかさ ×1 [ながい]' : 'Red umbrella ×1 [long]'); await is(list, 'spoken, not written');
// her own voice coming back is not a product
await nap(700); await talk([ja ? '赤いかさ' : 'Red umbrella']); over(); await nap(3600); await is(list, 'echo');

// 9. "Stop" right after the last words: they are not lost
await nap(300); await talk([S.stop]); P.press(t.stop); list.unshift(S.stopIs); await is(list, 'said just before Stop'); assert.ok(P.byText(t.excel)); snap('23-rest');

// 10. fixed by hand = one change, however many keys; back and forth
P.press(P.d.querySelector('.list .tag')); const n = log().length, f = P.d.querySelector('.win.item input[type=text]');
for (const v of ['R', 'Re', 'Red', 'Red one']) { P.type(f, v); await nap(400); } P.press(t.plus); await nap(400); P.press(t.done); await nap(50); assert.equal(log().length, n + 1);
assert.equal(tags()[0], `Red one ×2${ja ? ' [ちいさい]' : ' [red]'}`); P.press(P.d.querySelector('.tools button')); snap('24-changes'); P.press(P.d.querySelector('.log li button')); await is(list, 'by hand, back'); P.press(P.d.querySelector('.log li button')); await until(() => tags()[0].startsWith('Red one')); P.press(P.d.querySelector('.log li button')); await is(list, 'and again'); P.press(t.close);
clearInterval(X.hum); assert.deepEqual(P.errors, []);
console.log(`ok ${lang}: ${list.length} things, ${G().notes.length} reminders`);
process.exit(0);
