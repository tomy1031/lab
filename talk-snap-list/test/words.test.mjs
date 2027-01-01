// Reading her words: names exactly as she said them, numbers, and telling a product from chat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readTalk, nameAsSaid, number, tidy } from '../js/words.js';

const show = (r) => (r.kind === 'items' ? r.items.map((i) => `${i.name} ×${i.qty}${i.features.map((f) => ` [${f}]`).join('')}`).join(' | ') : r.kind === 'qty' ? `=${r.qty}` : r.kind === 'more' ? `+${r.features.join()}` : r.kind);

test('English', () => {
  for (const [said, want] of Object.entries({
    'Okay so this is a strawberry hair clip it’s pink with little pearls on it there’s three of them': 'strawberry hair clip ×3 [pink] [with little pearls on it]',
    'Blue mug with a big handle, two. And a cat plate, kinda small.': 'Blue mug ×2 [with a big handle] | cat plate ×1 [kinda small]',
    "This one is called Moonlight Mug and it's blue, I have four of them": 'Moonlight Mug ×4 [blue]',
    'The name is Girl with a Pearl Earring, poster, two': 'Girl with a Pearl Earring ×2 [poster]',
    'Three blue mugs': 'blue mugs ×3', 'a pair of socks, striped': 'socks ×2 [striped]', 'hello kitty pouch': 'hello kitty pouch ×1', "Levi's jeans, size five": "Levi's jeans ×1 [size five]",
    'um so a uh blue notebook with stars five': 'blue notebook ×5 [with stars]', 'In a jar. And a wooden lid': 'In a jar ×1 | wooden lid ×1',
    'No wait, four plates.': '=4', 'three of them': '=3', 'twenty five': '=25', 'Oh and it smells like vanilla': '+it smells like vanilla',
    'Hi Mimi, how are you?': 'chat', 'Thank you!': 'chat', okay: 'chat', 'Hang on, let me get the next one.': 'chat', 'What is this': 'chat', "I don't know what this is": 'chat', "No, that's it": 'chat',
  })) assert.equal(show(readTalk(said, 'en')), want, said);
});

test('Japanese', () => {
  for (const [said, want] of Object.entries({
    'えっと、いちごのヘアクリップ、ピンクで小さいパールがついてて、3つあります。': 'いちごのヘアクリップ ×3 [ピンクで小さいパールがついてて]',
    '青いマグカップ、取っ手が大きい、2個。あと猫のお皿、ちょっと小さめ。': '青いマグカップ ×2 [取っ手が大きい] | 猫のお皿 ×1 [ちょっと小さめ]',
    '名前は月のマグカップです。色は青、2個': '月のマグカップ ×2 [色は青]', '「ねこのおさら」、白い、三枚': 'ねこのおさら ×3 [白い]', '次はバニラのキャンドルです。ガラスのびん、十二個': 'バニラのキャンドル ×12 [ガラスのびん]',
    'これはまんが、全部で五冊': 'まんが ×5', 'はいいろのマグカップ3個': 'はいいろのマグカップ ×3', 'きつねのぬいぐるみ、ふわふわ': 'きつねのぬいぐるみ ×1 [ふわふわ]', 'ピンクのリボン、取っ手が2つ': 'ピンクのリボン ×1 [取っ手が2つ]',
    'ちがう、4つ': '=4', 'あ、ちがう、お皿は4まい。': '=4', '3つあります': '=3', 'ありがとう': 'chat', '聞こえてる？': 'chat', 'これなんだっけ': 'chat', 'ちょっと待って、次のを持ってくる': 'chat',
  })) assert.equal(show(readTalk(said, 'ja')), want, said);
  assert.equal(tidy('いちご の ヘア クリップ 3 つ'), 'いちごのヘアクリップ3つ');
});

test('the name is what she said, whatever Gemini made of it', () => {
  const as = (name, said, lang, f = []) => { const r = nameAsSaid(name, said, lang, f); return `${r.name}${r.features.map((x) => ` [${x}]`).join('')}`; };
  assert.equal(as('strawberry hair clip', 'Okay so this is a strawberry hair clip it’s pink', 'en', ['pink']), 'strawberry hair clip [pink]');
  assert.equal(as('hair clip', 'Pink strawberry hair clip, with pearls', 'en', ['pink', 'strawberry', 'with pearls']), 'pink strawberry hair clip [with pearls]', 'shortened');
  assert.equal(as('strawberry hair clip', 'Three strawberry hair clips, pink', 'en'), 'strawberry hair clips');
  assert.equal(as('Strawberry Barrette', 'Strawberry hair clip, pink, three', 'en'), 'Strawberry hair clip', 'another word');
  assert.equal(as('blue mug', 'Blue coffee mug, chipped', 'en'), 'Blue coffee mug'); assert.equal(as('mug', 'Look at this mug, it’s blue', 'en', ['blue']), 'mug [blue]');
  assert.equal(as('Blue cup', "This one is called Moonlight Mug, it's blue", 'en', ['blue']), 'Moonlight Mug [blue]', 'a title');
  assert.equal(as('cat dish', 'Blue mug with a big handle, two. And a cat plate, kinda small.', 'en', ['kinda small']), 'cat plate [kinda small]');
  assert.equal(as('strawberry hair clip', 'strawbery hair clipp, pink', 'en'), 'strawberry hair clip', 'only the spelling differs');
  assert.equal(as('Strawberry hair clip', 'いちごのヘアクリップ、ピンク', 'ja', ['ピンク']), 'いちごのヘアクリップ [ピンク]', 'translated');
  assert.equal(as('マグカップ', '青いマグカップ、取っ手が大きい', 'ja', ['青い', '取っ手が大きい']), '青いマグカップ [取っ手が大きい]'); assert.equal(as('月のカップ', '名前は月のマグカップです。', 'ja'), '月のマグカップ');
  assert.equal(nameAsSaid('mug', '', 'en').how, ''); assert.equal(as('mug', '', 'en'), 'mug');
});

test('numbers', () => { assert.deepEqual(['twenty five', 'a dozen', 'half a dozen', 'a pair', '十二', '二十三', '百二十', '３', 'よっつ', 'seven'].map(number), [25, 12, 6, 2, 12, 23, 120, 3, 4, 7]); });
