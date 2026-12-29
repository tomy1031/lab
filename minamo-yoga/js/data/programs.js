// js/data/programs.js — パターンと 時間から、ひとつづきの レッスンを 組み立てる。
//   compose({ pattern, minutes, mode, set, on }, dur) → { parts, sec, on, … }
//   pattern: 下の PATTERNS の id、mode: 'more' ポーズを 多めに／'long' ひとつを 長めに、set: 組み合わせ（0〜2）、on: 自分で えらんだ ポーズ（なければ おまかせ）
import { BLOCKS, PRACTICE, bridge, postureOf, secondsOf, say, REST } from './blocks.js';

const SIT = ['neck', 'shoulder', 'sideSit', 'twist'], MAT = ['cat', 'lunge'], STAND = ['sky', 'side', 'fold', 'chair', 'warrior', 'tree'], FLOOR = ['fly', 'long'], LIE = ['hug', 'lieTwist'];
/* seq: つなぐ 順番。sets: 組み合わせ（名前と、先に 入れる ポーズの 順）。時間が 長いほど、後ろの ポーズまで 入る。
   sky: 一回の あいだに うつっていく 空。end: 'rest' 寝て休み 起きて おわる・'sleep' 寝たまま・'sit' すわって・'stand' 立って */
export const PATTERNS = [
  { id: 'full', icon: 'lotus', title: ['通し：全身ひと通り', 'Full Flow'], sub: ['すわる・立つ・床・寝る。夜明けから星空まで、一日をめぐります', 'Seated, standing, floor and rest, as one day passes from dawn to stars'], sky: ['dawn', 'morning', 'day', 'dusk', 'night'], music: { sit: 'kalimba', mat: 'kalimba', stand: 'morning', floor: 'night', lie: 'night' }, hello: 'f01', base: 'sit', end: 'rest', mins: [10, 15, 20, 30, 45], std: 20,
    seq: [...SIT, ...MAT, ...STAND, ...FLOOR, ...LIE], sets: [
      [['まんべんなく', 'Balanced'], ['neck', 'cat', 'sky', 'hug', 'side', 'fly', 'warrior', 'twist', 'long', 'shoulder', 'fold', 'tree', 'lieTwist', 'lunge', 'sideSit', 'chair']],
      [['背中と腰', 'Back & hips'], ['cat', 'hug', 'fold', 'twist', 'lieTwist', 'long', 'lunge', 'side', 'sideSit', 'fly', 'sky', 'chair', 'shoulder', 'neck', 'warrior', 'tree']],
      [['足とバランス', 'Legs & balance'], ['sky', 'warrior', 'long', 'tree', 'lunge', 'fly', 'chair', 'hug', 'fold', 'cat', 'side', 'lieTwist', 'neck', 'twist', 'shoulder', 'sideSit']] ] },
  { id: 'neck', icon: 'shoulder', title: ['首・肩・背中', 'Neck & Shoulders'], sub: ['仕事や勉強の合間に', 'For a break from the desk'], sky: ['day', 'dusk'], music: 'kalimba', hello: 'g01', base: 'sit', end: 'sit', mins: [5, 10, 15, 20], std: 10,
    seq: [...SIT, 'cat', 'sky', 'side', 'fold'], sets: [
      [['首と肩', 'Neck & shoulders'], ['neck', 'shoulder', 'sideSit', 'twist', 'cat', 'sky', 'side', 'fold']],
      [['背中', 'Back'], ['cat', 'twist', 'sideSit', 'fold', 'shoulder', 'neck', 'side', 'sky']],
      [['立って大きく', 'Standing & wide'], ['shoulder', 'sky', 'side', 'neck', 'fold', 'twist', 'sideSit', 'cat']] ] },
  { id: 'legs', icon: 'legs', title: ['腰と脚', 'Hips & Legs'], sub: ['すわり疲れ、立ち疲れに', 'After long hours of sitting or standing'], sky: ['morning', 'day', 'dusk'], music: { sit: 'morning', mat: 'morning', stand: 'morning', floor: 'kalimba', lie: 'kalimba' }, hello: 'h01', base: 'sit', end: 'rest', mins: [10, 15, 20, 30], std: 15,
    seq: ['cat', 'lunge', 'fold', 'chair', 'warrior', 'tree', ...FLOOR, ...LIE], sets: [
      [['まんべんなく', 'Balanced'], ['cat', 'lunge', 'fly', 'hug', 'long', 'lieTwist', 'warrior', 'fold', 'chair', 'tree']],
      [['床だけで', 'Floor only'], ['fly', 'lunge', 'long', 'hug', 'lieTwist', 'cat']],
      [['立って、しっかり', 'Standing strength'], ['warrior', 'chair', 'lunge', 'long', 'fold', 'tree', 'hug', 'fly', 'cat', 'lieTwist']] ] },
  { id: 'morning', icon: 'sun', title: ['朝のめざめ', 'Morning'], sub: ['朝日といっしょに、大きく', 'Wide and open, with the sunrise'], sky: ['dawn', 'morning'], music: 'morning', hello: 'b01', base: 'stand', end: 'stand', mins: [5, 10, 15, 20], std: 10,
    seq: [...MAT, ...STAND], sets: [
      [['立って、のびのび', 'Standing stretch'], ['sky', 'side', 'fold', 'warrior', 'chair', 'tree', 'cat', 'lunge']],
      [['ゆっくり起きる', 'Slow start'], ['cat', 'sky', 'side', 'lunge', 'fold', 'tree', 'warrior', 'chair']],
      [['しっかり動く', 'More energy'], ['sky', 'chair', 'warrior', 'lunge', 'tree', 'fold', 'side', 'cat']] ] },
  { id: 'night', icon: 'moon', title: ['ねるまえ', 'Before Sleep'], sub: ['床でゆっくり、星空の下で休む', 'On the floor, resting under the stars'], sky: ['dusk', 'night'], music: 'night', hello: 'c01', base: 'sit', end: 'sleep', mins: [10, 15, 20, 30], std: 10,
    seq: ['neck', 'sideSit', 'twist', 'cat', ...FLOOR, ...LIE], sets: [
      [['まんべんなく', 'Balanced'], ['cat', 'fly', 'hug', 'long', 'lieTwist', 'neck', 'twist', 'sideSit']],
      [['腰と足のだるさ', 'Tired hips & legs'], ['fly', 'long', 'hug', 'lieTwist', 'cat', 'twist', 'sideSit', 'neck']],
      [['首とねじり', 'Neck & twists'], ['neck', 'hug', 'twist', 'lieTwist', 'sideSit', 'long', 'fly', 'cat']] ] },
  { id: 'seated', icon: 'seat', title: ['すわったまま', 'Seated'], sub: ['いすでも床でも。いちばんやさしい', 'Chair or floor. The gentlest one'], sky: ['day', 'dusk'], music: 'kalimba', hello: 'a01', base: 'sit', end: 'sit', mins: [5, 10, 15], std: 10,
    seq: SIT, sets: [
      [['首と肩から', 'Neck & shoulders'], ['neck', 'shoulder', 'sideSit', 'twist']],
      [['背中とわき', 'Back & sides'], ['sideSit', 'twist', 'shoulder', 'neck']] ] },
  { id: 'breath', icon: 'wave', title: ['呼吸だけ', 'Just Breathe'], sub: ['すわっても、寝ていても', 'Sitting or lying down'], sky: null, music: 'kalimba', hello: 'd00', base: 'sit', end: 'breath', mins: [3, 5, 10, 15], std: 3, seq: [], sets: [] },
];
export const patternOf = (id) => PATTERNS.find((p) => p.id === id);

const WORDS = ['keep', 'k1', 'soften', 'k5', 'k3', 'good', 'k6', 'k2', 'k4'], lerp = (a, b, k) => Math.round(a + (b - a) * k), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const OPEN = ['すわって呼吸', 'Settle and breathe'], CLOSE = ['しめくくり', 'Closing'];

/** えらんだ ポーズを、部品の ならびに する。x: とどまる 長さ（0〜1）、main: 長めに する ポーズ（組み合わせの 主役）、again: 二周する 所、rest: 寝て 休む 呼吸、last: 最後の 呼吸 */
function build(P, ids, { x, again, rest, last, stars, brief, main = [] }) {
  let wi = 0; const word = () => WORDS[wi++ % WORDS.length], c = (first) => ({ first, word }), parts = []; let pose = P.base;
  const add = (name, make, o = {}) => { const beats = make(pose); parts.push({ name, beats, make, ...o, music: typeof P.music === 'string' ? P.music : P.music[o.zone] || parts.at(-1)?.music || P.music.sit }); for (const b of beats) for (const k of [b.p, b.pi, b.po]) if (k) pose = [].concat(k).at(-1); };
  const br = lerp(2, 6, Math.min(1, x));
  // はじまり
  const standing = P.base === 'stand' && (!ids.length || BLOCKS[ids[0]].at === 'stand');
  if (P.id === 'breath') { const n = Math.max(6, last), at = {}; for (const [i, w] of [[0, 'd04'], [9, 'k2'], [18, 'k4'], [30, 'k3'], [44, 'k1'], [60, 'k2'], [74, 'k4']]) if (i < n - 3) at[i] = w; add(['光の輪と呼吸', 'Breathe with the Ring'], () => [say('d00', 'sit', 3), say('d02'), say('d03'), { b: 4, ...REST, cue: 2 }, { b: n - 5, i: 4, o: 6.5, at }, say('d05'), { b: 1, i: 5, o: 7 }, say('d06')], { look: 'up' }); return parts; }
  if (standing) add(['山のポーズ', 'Mountain Pose'], () => [say(P.hello, 'stand', 3), ...(brief ? [say('b02', 'mountain', 4)] : [say('b02'), say('b03', 'mountain', 4)]), say('nopain'), { b: br, ...REST, cue: Math.min(2, br) }]);
  else add(OPEN, () => [say(P.hello, 'sit', 3), say(/^(neck|seated)$/.test(P.id) ? 'a02' : 'c02'), ...(brief ? [] : [say('a03')]), say('nopain'), say(P.end === 'sleep' ? 'c03' : 'a04'), { b: br, ...REST, cue: Math.min(2, br) }]);
  // ポーズ。同じ 姿勢の まとまりごとに、必要なら 二周する
  const zones = []; for (const id of ids) { const z = BLOCKS[id].zone, l = zones.at(-1); if (l && l.z === z) l.ids.push(id); else zones.push({ z, ids: [id] }); }
  for (const { z, ids: L } of zones) for (let r = 0; r <= (again[z] || 0); r++) L.forEach((id, i) => { const B = BLOCKS[id], n = lerp(...B.n, clamp(x + (main.includes(id) ? .16 : -.05), 0, /^(chair|warrior|tree)$/.test(id) ? 1 : 1.3)); add(B.name, (from) => [...bridge(from, B.at), ...(r && !i ? [say('t07')] : []), ...B.make(c(!r), n)], { id, zone: B.zone, look: B.look, turn: B.turn || 0, palms: B.palms, round: r }); });
  // おわり
  if (P.end === 'rest' || P.end === 'sleep') {
    const sl = P.end === 'sleep', deep = { i: 4, o: 7 };
    add(stars ? ['星をながめる', 'Rest Under the Stars'] : ['空をながめる', 'Rest Under the Sky'], (from) => [...bridge(from, 'lie'), say('c19', ['lieBent', 'rest'], 8), { b: 1, ...deep }, say('c20'), { b: 1, ...deep }, say('c21'), { b: 1, ...deep }, say(stars ? 'c22' : 'e01'), { b: rest, ...deep, still: 1 }, say('c23'), { w: 3 }, ...(sl ? [say('c24'), { w: 2 }, say('c25')] : [])], { zone: 'lie', look: 'up', turn: 78, dim: 1 });
    if (!sl) add(CLOSE, (from) => [...bridge(from, 'sit'), say('e02', 'sitPray', 6), { b: last, i: 4, o: 6.5, eyes: 1 }, say('e03')], { look: 'up' });   // まだ 空を 見ている 間は、先生も 空に いる
  } else if (postureOf(pose) === 'stand') add(CLOSE, () => [say('b27', 'standPray', 6), { b: last, ...REST, cue: 1 }, say(P.id === 'morning' ? 'b28' : 'e03')]);
  else if (P.id === 'morning') add(CLOSE, (from) => [...bridge(from, 'stand'), say('b27', 'standPray', 6), { b: last, ...REST, cue: 1 }, say('b28')]);
  else add(['手を合わせる', 'Palms Together'], (from) => [...bridge(from, 'sit'), say('a19', 'sitPray', 6), say('a20'), { b: last, i: 4, o: 6.5, cue: 1, eyes: 1 }, say(P.id === 'neck' || P.id === 'seated' ? 'a21' : 'e03')]);
  return parts;
}

const memo = new Map();
export function compose(o, dur, key = '') {
  const P = patternOf(o.pattern), k = JSON.stringify([key, o.pattern, o.minutes, o.mode, o.set, o.on, o.stars]); if (memo.has(k)) return memo.get(k);
  const main = o.on ? [] : (P.sets[o.set || 0]?.[1] || []).slice(0, Math.ceil(P.seq.length * .32)), goal = o.minutes * 60, long = o.mode === 'long', stars = o.stars ?? (P.sky?.at(-1) === 'night'), total = (ids, q) => { const parts = build(P, ids, { again: {}, rest: 4, last: 2, stars, brief: goal <= 300, main, ...q }); return { parts, sec: parts.reduce((n, p) => n + (p.sec = secondsOf(p.beats, dur)), 0) }; };
  const order = (L) => P.seq.filter((id) => L.includes(id)), lies = P.end === 'rest' || P.end === 'sleep';
  // 休む 長さの めやす：ねるまえは 全体の 25%、そのほかは 13%
  const restTo = lies ? clamp(Math.round(goal * (P.end === 'sleep' ? .25 : .13) / 11), 3, 40) : 0, restMax = lies ? Math.min(P.end === 'sleep' ? 55 : 32, Math.round(Math.max(restTo * 1.6, 8))) : 0, lastTo = P.id === 'breath' ? 0 : goal < 420 ? 2 : 3, lastMax = lies ? 5 : 9;
  // 1. ポーズを えらぶ
  let ids; if (o.on) ids = order(o.on); else { ids = []; const x0 = long ? .5 : .12; for (const id of P.sets[o.set || 0]?.[1] || []) { const t = order([...ids, id]); if (!ids.length || total(t, { x: x0, rest: restTo, last: lastTo }).sec <= goal * 1.01) ids = t; } }
  // 2. とどまる 長さ・休む 長さ・二周目で、時間に 合わせる
  let best = null; const take = (q) => { const r = total(ids, q), e = Math.abs(r.sec - goal) + (r.sec > goal + 20 ? 40 : 0); if (!best || e < best.e - .5) best = { ...r, e, q }; return r.sec; };
  if (P.id === 'breath') { for (let n = 6; n < 120; n++) if (take({ last: n, x: .3 }) > goal + 20) break; }
  else {
    const zones = ['stand', 'sit', 'lie', 'floor', 'mat'].filter((z) => ids.some((id) => BLOCKS[id].zone === z)), again = {};
    for (let step = 0; ; step++) {
      let q = null; for (let x = 0; x <= (long ? 1.2501 : .65); x += .05) { const t = { x, again: { ...again }, rest: restTo, last: lastTo }; if (take(t) <= goal || !q) q = t; else break; }
      for (let r = Math.max(3, restTo - 3); lies && r <= restMax; r++) if (take({ ...q, rest: r }) > goal + 12) break;
      const q2 = lies && best.q.x === q.x ? best.q : q; for (let l = 2; l <= lastMax; l++) if (take({ ...q2, last: l }) > goal + 12) break;
      if (best.e < 25 || !zones.length || step >= zones.length * 2 || best.sec > goal) break; const z = zones[step % zones.length]; again[z] = (again[z] || 0) + 1;
    }
  }
  // 3. 半分の 知らせ・空の うつりかわりの ために、はじまる 時刻を 入れる
  const { parts } = best; let t = 0; for (const p of parts) { p.t0 = t; t += p.sec; }
  if (t >= 14 * 60 && P.id !== 'breath') { const h = parts.findIndex((p) => p.t0 >= t * .44 && p.t0 <= t * .58 && !p.dim); if (h > 0) { const p = parts[h], m = p.make; p.make = (from) => [say('t06'), ...m(from)]; p.beats = [say('t06'), ...p.beats]; const d = secondsOf([say('t06')], dur); p.sec += d; for (let i = h + 1; i < parts.length; i++) parts[i].t0 += d; t += d; } }
  const q = parts.find((p) => p.dim), qi = q ? q.beats.findIndex((b) => b.still) : -1, still = q ? (q.t0 + secondsOf(q.beats.slice(0, qi), dur)) / t : 0;   // だまって 休みはじめる ところ（空は ここまでに 夜へ）
  const r = { ...P, parts, still, sec: t, on: ids, own: !!o.on, minutes: o.minutes, stars, sleep: P.end === 'sleep', poses: ids.length }; memo.set(k, r); if (memo.size > 400) memo.delete(memo.keys().next().value); return r;
}
export { PRACTICE, BLOCKS };
