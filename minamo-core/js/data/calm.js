// js/data/calm.js — 瞑想。ポーズは なく、ことばと だまっている 時間の ならび。n（だまって 呼吸する 数）を ふやして、えらんだ 時間に 合わせる
import { register, kit } from './poses.js';
import { say, REST } from './kit.js';
const { arms, sit } = kit;
const sitCalm = { ...sit, nk: [5, 0, 0], ...arms((s) => ({ w: ['hip', s * .035, .015 + (s > 0 ? .022 : 0), .205], e: [s, -.25, -.2], f: [-s, 0, .12], n: [0, 1, .05], g: .22 })) };
register({ sitCalm });

const SLOW = { i: 4, o: 6.5 }, UP = { look: 'up' };
const begin = (...more) => [['楽な形になる', 'Settle In'], () => [say('z01', 'sitCalm', 4), say('z02'), say('z03'), { b: 2, ...REST, cue: 2 }, ...more], UP];
const finish = [['もどってくる', 'Coming Back'], () => [say('z90'), { w: 3 }, say('z91'), { b: 1, i: 5, o: 7 }, say('z92', 'sitPray', 6)], UP];
const quiet = (n, at) => (n > 0 ? [{ b: n, ...SLOW, eyes: 1, still: 1, at: at || {} }] : []);
/** 体を めぐる：11 か所に k 呼吸ずつ、のこりは さいごの 静かな 時間 */
const scan = (n, tail) => { const L = [[['足から腰へ', 'Feet to Hips'], ['z11', 'z12', 'z13']], [['おなかと背中', 'Belly and Back'], ['z14', 'z15', 'z16']], [['手から肩へ', 'Hands to Shoulders'], ['z17', 'z18']], [['顔', 'Face'], ['z19']]], k = Math.min(9, Math.max(1, Math.floor(n * .72 / 10))), left = Math.max(0, n - k * 10); return [...L.map(([name, ids]) => [name, () => ids.flatMap((id) => [say(id), { b: k, ...SLOW, eyes: 1 }]), UP]), [['体ぜんぶ', 'Whole Body'], () => [say('z1a'), { b: k, ...SLOW, eyes: 1 }, ...tail(left)], { look: 'up', dim: 1 }]]; };
const NUM = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i, 'n' + (i + 1)]));

const base = { g: 'calm', base: 'sitCalm', seq: [], sets: [], sky: ['night'], music: 'night' };
export const CALM_PATTERNS = [
  { ...base, id: 'scan', icon: 'body', title: ['体をめぐる瞑想', 'Body Scan'], sub: ['足のうらから顔まで、順番にゆるめていく', 'Softening from the soles of your feet to your face'], mins: [10, 15, 20, 30], std: 10, note: ['足のうらから顔まで、順番に気持ちを向けて、ゆるめていきます。寝たままでもできます。', 'Bring your attention from your feet to your face, softening as you go. Lying down is fine.'],
    solo: (n) => [begin(say('z10')), ...scan(n, (m) => (m ? [say('z52'), ...quiet(m)] : [])), finish] },
  { ...base, id: 'count', icon: 'count', title: ['数える呼吸', 'Counting Breaths'], sub: ['考えごとが多い日に', 'For a busy mind'], mins: [5, 10, 15], std: 5, note: ['吐くたびに、一つ、二つと数えます。わからなくなったら、また一つから。', 'Count each breath out. If you lose count, simply begin again from one.'],
    solo: (n) => [begin(), [['いっしょに数える', 'Count Together'], () => [say('z20'), say('z21'), { b: 10, ...REST, eyes: 1, out: NUM }], UP], [['心の中で数える', 'Count Silently'], () => [say('z22'), ...quiet(n, n > 24 ? { 14: 'z51' } : {})], { look: 'up', dim: 1 }], finish] },
  { ...base, id: 'box', icon: 'box', title: ['四角い呼吸', 'Box Breathing'], sub: ['気持ちを切りかえたいときに', 'To reset and refocus'], mins: [3, 5, 10], std: 3, note: ['四つ吸って、四つ止めて、四つ吐いて、四つ止めます。苦しくなったら、止めずに呼吸してください。', 'In for four, hold for four, out for four, hold for four. If it feels uncomfortable, skip the holds.'],
    solo: (n) => [[['四角い呼吸', 'Box Breathing'], () => [say('z01', 'sitCalm', 4), say('z30'), say('z31'), { b: 3, i: 4, h1: 4, o: 4, h2: 4, cue: 3 }, { b: n, i: 4, h1: 4, o: 4, h2: 4, at: { 6: 'k4', 14: 'k3', 24: 'k6' } }], UP], finish] },
  { ...base, id: 'kind', icon: 'heart', title: ['やさしい言葉', 'Kind Words'], sub: ['自分へ、大切な人へ、みんなへ', 'To yourself, someone dear, and everyone'], music: 'kalimba', mins: [5, 10, 15], std: 5, note: ['「おだやかでありますように」と、心の中でくり返します。自分へ、大切な人へ、みんなへ。', 'Silently repeat kind wishes: for yourself, for someone dear, and for everyone.'],
    solo: (n) => { const k = Math.min(6, Math.max(1, Math.floor(n * .8 / 7))), left = Math.max(0, n - k * 7), br = { b: k, ...SLOW, eyes: 1 }; return [begin(say('z40')), [['自分へ', 'To Yourself'], () => [say('z41'), br, say('z42'), br], UP], [['大切な人へ', 'To Someone Dear'], () => [say('z43'), br, say('z44'), br, say('z45'), br], UP], [['みんなへ', 'To Everyone'], () => [say('z46'), br, say('z47'), br, ...(left > 2 ? [say('z52')] : []), ...quiet(left)], UP], finish]; } },
  { ...base, id: 'quiet', icon: 'star', title: ['静かにすわる', 'Quiet Sitting'], sub: ['ことばは少しだけ', 'With very few words'], mins: [5, 10, 20, 30], std: 10, note: ['はじめに少しだけ案内して、あとは静かな時間です。', 'A few words at the start, then silence.'],
    solo: (n) => [begin(say('z50'), { b: 2, ...SLOW }, say('z51'), say('z52')), [['静かな時間', 'Silence'], () => quiet(n), { look: 'up', dim: 1 }], finish] },
  { ...base, id: 'sleep', icon: 'moon', title: ['眠りへ', 'Into Sleep'], sub: ['最後は、声をかけずに静かにおわります', 'Ends in silence, so you can drift off'], end: 'sleep', hush: 1, mins: [15, 20, 30, 45, 60], std: 20, note: ['体をゆるめたら、あとは星空と音だけ。おわりの声や鈴は鳴りません。ヘッドセットをつけたまま眠らないように、スマホやPCで聞くのがおすすめです。', 'After softening the body, only stars and quiet sound remain, with no voice or bell at the end. Best on a phone or computer, so you do not fall asleep in a headset.'],
    solo: (n) => { const k = Math.min(n, 60), tail = (m) => [say('z52'), { w: 1 }, say('z93'), ...quiet(m + n - k)]; return [begin(say('z10')), ...scan(k, tail)]; } },
];
