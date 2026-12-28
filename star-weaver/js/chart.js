// chart.js — turns a stage segment into timed events, following its song (score.js) section by section.
// Every pattern is a small exercise: open the chest, raise the arms, circle the shoulders, step sideways.
// The stars of a 'tune' bar are the notes of the melody, and hang as high as the notes do;
// the chorus belongs to the big sweeping moves, the quiet parts to poses and one long breath.
import * as THREE from 'three';
import { TAU, DEG, clamp } from './util.js';
import { barAt } from './score.js';

// [EN title, Japanese line, Japanese detail, icon]
const HEALTH_TIPS = [
  ['RELAX', '肩の力をぬいて、深呼吸', '肩が上がっていたら、ストンと落とそう', 'heart'],
  ['BRACE', 'おへそを軽く引きしめて', 'お腹に少し力を入れると腰が安定します', 'shield'],
  ['BREATHE', '呼吸を止めないで', '吐きながら腕を伸ばすと楽になります', 'heart'],
  ['EASY', 'ひじは軽くゆるめてOK', '腕は伸ばしきらなくても届きます', 'hand'],
  ['LISTEN TO YOUR BODY', '痛みが出たら無理せずスキップ', 'ミスしても大丈夫。気持ちよく動ける範囲で', 'heart'],
  ['POSTURE', '胸を張って、目線は前へ', 'デスクワークの猫背をリセット', 'stand'],
];

const CAPTIONS = {
  orb: ['TOUCH', '青い星は左手、ピンクの星は右手でタッチ', 'リングに重なった瞬間がPERFECT', 'hand'],
  both: ['BOTH HANDS', 'ふたつ同時に来たら両手で！', '大きく腕をひらくほど肩甲骨が動きます', 'both'],
  high: ['REACH HIGH', '高い星は、腕をまっすぐ上へ', '肩まわりをぐーっと伸ばそう', 'up'],
  gold: ['GOLD STAR', '金色の星はどちらの手でもOK', '', 'star'],
  thread: ['TRACE', '光の彗星に手を重ねて、一緒に動かす', 'コーチのお手本と同じ大きな円をえがこう', 'orbit'],
  butterfly: ['DOUBLE CIRCLE', '両手で大きな円をえがこう', '肩甲骨から回すイメージで', 'orbit'],
  rainbow: ['RAINBOW', '両腕を横から上へ、ゆっくり', '下ろすときも彗星について行こう', 'yraise'],
  infinity: ['INFINITY', '両手をそろえて∞をえがこう', '腰ではなく胸から、やさしくひねる', 'infinity'],
  wing: ['WING', '両腕を横に大きく広げてキープ', '胸をひらいて肩甲骨をよせる', 'wing'],
  sky: ['Y-RAISE', '両手を上げてYの字でキープ', '背すじを伸ばして、肩は下げたまま', 'yraise'],
  step: ['SIDE STEP', '光のカーテンをよけて横にステップ', '矢印の方向へ。足元の光るマークに移動', 'steps'],
  duck: ['DUCK', '光のバーは軽くひざを曲げてくぐる', '背中はまっすぐ、お尻を少し後ろへ', 'squat'],
  twist: ['TWIST', 'うずまきの星は反対の手で', '体をやさしくひねって届けよう', 'spiral'],
};

// ---------- patterns ----------
// gen(g, beat) emits events starting at `beat` (beats from the stage downbeat); bars = length
const P = {
  rest: { bars: 1, gen() {} },
  tune: { bars: 1, gen(g, b) { g.tune(b); } },
  open: { bars: 1, gen(g, b) { g.pair(b, 'wide'); g.pair(b + 2, 'y'); } },
  frontHalf: { bars: 1, gen(g, b) { g.orb(b, 'L', 'front'); g.orb(b + 2, 'R', 'front'); } },
  frontAlt: { bars: 1, gen(g, b) { g.orb(b, 'L', 'front'); g.orb(b + 1, 'R', 'front'); g.orb(b + 2, 'L', 'front'); g.orb(b + 3, 'R', 'front'); } },
  climb: {
    bars: 1, sided: true,
    gen(g, b, s) {
      const [a, o] = s < 0 ? ['L', 'R'] : ['R', 'L'];
      g.orb(b, a, 'front'); g.orb(b + 1, a, 'y'); g.orb(b + 2, a, 'high'); g.orb(b + 3, o, 'front');
    },
  },
  widePulse: { bars: 1, gen(g, b) { g.pair(b, 'wide'); g.pair(b + 2, 'front'); } },
  skyPress: { bars: 1, gen(g, b) { g.pair(b, 'high'); g.pair(b + 2, 'low'); } },
  yRaise: { bars: 1, gen(g, b) { g.pair(b, 'y'); g.orb(b + 2, 'L', 'front'); g.orb(b + 3, 'R', 'front'); } },
  zigzag: {
    bars: 1, sided: true,
    gen(g, b, s) {
      const [a, o] = s < 0 ? ['L', 'R'] : ['R', 'L'];
      g.orb(b, a, 'y'); g.orb(b + 1, o, 'low'); g.orb(b + 2, o, 'y'); g.orb(b + 3, a, 'low');
    },
  },
  twist: { bars: 1, gen(g, b) { g.orb(b, 'R', 'cross', { twist: true }); g.orb(b + 2, 'L', 'cross', { twist: true }); } },
  goldTop: { bars: 1, gen(g, b) { g.orb(b, 'A', 'top'); g.orb(b + 2, 'L', 'wide'); g.orb(b + 3, 'R', 'wide'); } },
  runs8: {
    bars: 1,
    gen(g, b) {
      const seq = ['low', 'front', 'y', 'high', 'high', 'y', 'front', 'low'];
      seq.forEach((k, i) => g.orb(b + i * 0.5, i % 2 ? 'R' : 'L', k, { optional: i % 2 === 1 && i !== 7 }));
    },
  },
  // stars tumbling down: both arms sweep from overhead to the hips
  fall: {
    bars: 1, sided: true,
    gen(g, b, s) {
      const h = s < 0 ? 'LR' : 'RL';
      ['high', 'high', 'y', 'y', 'wide', 'wide', 'low'].forEach((k, i) => g.orb(b + i * 0.5, h[i % 2], k, { optional: i % 2 === 1 }));
    },
  },
  crown: {
    bars: 2,
    gen(g, b) {
      g.orb(b, 'L', 'high'); g.orb(b + 1, 'R', 'high'); g.orb(b + 2, 'L', 'y'); g.orb(b + 3, 'R', 'y');
      g.orb(b + 4, 'L', 'wide'); g.orb(b + 5, 'R', 'wide'); g.pair(b + 6, 'front');
    },
  },
  circle: { bars: 2, sided: true, gen(g, b, s) { g.circle(b, 8, s < 0 ? 'L' : 'R', 2); } },
  butterfly: { bars: 2, gen(g, b) { const d = g.rng.chance(0.5) ? 1 : -1; g.circle(b, 8, 'L', 2, d, 'butterfly'); g.circle(b, 8, 'R', 2, d, 'butterfly'); } },
  slow: { bars: 2, gen(g, b) { g.circle(b, 8, 'L', 1, 1, 'butterfly', true); g.circle(b, 8, 'R', 1, 1, 'butterfly', true); } },
  rainbow: { bars: 2, gen(g, b) { g.rainbow(b, 8, 'L', 2); g.rainbow(b, 8, 'R', 2); } },
  infinity: { bars: 2, gen(g, b) { g.infinity(b, 8); } },
  wing: { bars: 1, gen(g, b) { g.gate(b, 2, 'wing'); } },
  sky: { bars: 1, gen(g, b) { g.gate(b, 2, 'sky'); } },
  step: { bars: 1, move: true, gen(g, b) { g.wall(b + 2); g.orb(b + 3, g.rng.chance(0.5) ? 'L' : 'R', 'front'); } },
  duck: { bars: 1, move: true, gen(g, b) { g.bar(b + 1); g.pair(b + 3, 'high'); } },
  stepWide: { bars: 1, move: true, gen(g, b) { g.pair(b, 'wide'); g.wall(b + 2.5); } },
  home: { bars: 1, gen(g, b) { g.wallTo(b + 2, 0); } },
};

// What each section is made of: a few four-bar phrases to draw from ('first' always opens the section).
// Tune bars keep the ear on the melody; the bars between them carry the exercise.
const lines = (str) => str.split('|').map((l) => l.trim().split(' '));
const PLAN = {
  warm: {
    I: lines('rest frontHalf frontHalf frontHalf'),
    V: { first: lines('tune tune circle'), rest: lines('tune tune rainbow | tune tune butterfly') },
    O: lines('tune wing sky rest'),
  },
  lake: {
    I: lines('rest frontAlt widePulse frontAlt | rest widePulse frontAlt climb | rest frontAlt frontHalf climb'),
    V: lines('tune climb tune widePulse | tune yRaise tune wing | tune goldTop circle | tune skyPress tune frontAlt | tune frontAlt tune sky'),
    B: lines('tune tune tune tune'),
    C: { first: lines('open tune butterfly | open tune rainbow | butterfly tune widePulse'), rest: lines('tune tune rainbow | tune tune butterfly | tune tune tune wing | tune tune circle') },
    K: lines('wing tune tune rest | sky tune tune rest'),
  },
  river: {
    I: lines('rest frontHalf widePulse frontHalf | rest widePulse frontHalf step'),
    V: lines('tune step tune stepWide | infinity tune step | tune twist step wing | tune step zigzag step | circle tune step'),
    B: lines('tune tune tune tune'),
    C: { first: lines('butterfly tune step | open tune infinity | open step rainbow'), rest: lines('tune step butterfly | tune step rainbow | tune tune infinity | circle tune sky') },
    K: { first: lines('wing rest slow'), rest: lines('tune tune tune rest | tune tune sky rest') },
    O: lines('tune widePulse wing rest'),
  },
  meteor: {
    I: lines('rest frontAlt fall climb | rest widePulse frontAlt fall | rest fall frontAlt step'),
    V: lines('tune step tune duck | tune fall tune step | tune zigzag step tune | tune twist duck tune | runs8 step tune duck | tune step wing duck'),
    B: lines('tune tune tune tune'),
    C: { first: lines('open fall butterfly | open step rainbow | butterfly tune fall'), rest: lines('tune step tune fall | tune duck crown | tune fall infinity | tune duck rainbow | tune fall tune sky') },
    K: { first: lines('sky rest slow'), rest: lines('tune tune tune rest | tune tune wing rest') },
  },
  aurora: {
    I: lines('rest frontAlt climb widePulse | rest climb frontAlt yRaise | rest frontAlt zigzag step'),
    V: lines('tune climb tune step | tune runs8 tune duck | tune skyPress step tune | tune twist runs8 step | tune goldTop tune duck | tune step zigzag wing'),
    B: lines('tune tune tune tune'),
    C: { first: lines('open tune butterfly | open tune rainbow | butterfly tune runs8'), rest: lines('tune runs8 crown | tune step runs8 tune | tune runs8 butterfly | tune duck tune runs8 | tune duck rainbow') },
    K: { first: lines('wing rest slow'), rest: lines('tune tune tune rest | tune tune sky rest') },
    O: lines('tune tune wing rest'),
  },
};
// how a melody becomes stars: every = finest grid in sixteenths, most = stars per bar, at = height from low to high notes.
// Only the top note of a phrase is a stretch straight up: shoulders get the peak, not a wall of it
const TUNE = {
  warm: { every: 4, most: 3, at: ['front', 'front', 'wide', 'y'] },
  lake: { every: 4, most: 3, chorus: 2, at: ['low', 'front', 'wide', 'y'], peak: 'high' },
  river: { every: 4, most: 3, at: ['low', 'front', 'wide', 'y'], peak: 'high' },
  meteor: { every: 2, most: 4, at: ['low', 'front', 'wide', 'y'], peak: 'high' },
  aurora: { every: 2, most: 4, at: ['low', 'front', 'wide', 'y'], peak: 'high' },
};

// cool-down: a fixed routine of slow holds (in beats)
function coolRoutine(quick, backCare) {
  const r = [
    ['crown', 8, 'OVERHEAD STRETCH', 'のび〜っと両手を上に', 'ゆっくり吸って、吐いて', 'stretch'],
    ['rest', 4],
    ['crossR', 8, 'CROSS-BODY · RIGHT', '右腕を胸の前へ', '左手でひじを軽く引きよせて', 'hand'],
    ['crossL', 8, 'CROSS-BODY · LEFT', '左腕を胸の前へ', '右手でひじを軽く引きよせて', 'hand'],
    ['wing', 8, 'CHEST OPENER', '胸をひらいて肩甲骨をよせる', 'あごを軽く引いて、肩は下げたまま', 'wing'],
  ];
  if (!quick) {
    r.push(['gaze', 16, 'NECK FLOW', '首をゆっくり、光を目で追って', '体は正面のまま。気持ちいい範囲で', 'eye']);
    if (!backCare) { r.push(['bendL', 6, 'SIDE STRETCH · LEFT', '両手を上げて左へ、体の横を伸ばす', '', 'stretch']); r.push(['bendR', 6, 'SIDE STRETCH · RIGHT', '右へ、体の横を伸ばす', '', 'stretch']); }
    r.push(['slowCircle', 8, 'SLOW CIRCLES', 'ゆっくり大きく肩まわし', '', 'orbit']);
  }
  r.push(['crown', 8, 'FINAL STRETCH', '最後にもう一度、大きくのび', 'おつかれさまでした！', 'stretch']);
  return r;
}
export function coolBars(quick, backCare) {
  const beats = coolRoutine(quick, backCare).reduce((a, x) => a + x[1] + (x[0] === 'rest' ? 0 : 2), 0);
  return 1 + Math.ceil(beats / 4) + 1;
}

// ---------- generator ----------
export class Gen {
  constructor(seg, ctx) {
    this.seg = seg; this.ctx = ctx; this.rng = ctx.rng; this.body = ctx.body; this.events = []; this.busy = {};
  }
  T(beat) { return this.seg.t0 + beat * this.seg.beatSec; }
  get laneX() { return this.ctx.lane * this.ctx.laneW; }

  // the first time a move comes up: one line about it, just before. If another line is still up, wait for the next time
  introduce(key, t) {
    const c = this.ctx;
    if (c.seen.has(key) || !CAPTIONS[key]) return;
    const at = Math.max(t - this.seg.barSec * 1.4, c.talkUntil ?? -9);
    if (at > t - 1) return;
    c.seen.add(key);
    c.talkUntil = at + 4;
    const [en, text, sub, icon] = CAPTIONS[key];
    this.events.push({ type: 'caption', t: at, dur: 3.8, en, text, sub, icon, key });
  }

  // what the music is doing under a beat: the melody note that starts there, or a chord note as high as the star
  noteAt(beat, name) {
    if (!this.seg.form) return 0; // tutorial
    const step = Math.round(beat * 4), b = barAt(this.seg, Math.floor(step / 16)), n = b.notes.find((x) => x.step === step % 16);
    if (n) return n.midi;
    const T = b.chord.tones, k = { low: 0, front: 1, cross: 1, wide: 2, y: 3 }[name];
    return k === undefined ? T[0] + 24 : T[k % T.length] + (k < T.length ? 12 : 24);
  }

  // a hand that has just come out of a sweep gets a beat to come back
  tired(hand, beat) { const b = this.busy[hand]; return b !== undefined && beat < b + 0.75; }

  orb(beat, hand, name, { alone = true, ...extra } = {}) {
    if (hand === 'A' ? this.tired('L', beat) && this.tired('R', beat) : this.tired(hand, beat)) {
      const other = hand === 'L' ? 'R' : 'L';
      if (!alone || hand === 'A' || extra.twist || this.tired(other, beat)) return;
      hand = other;
    }
    const side = hand === 'L' ? -1 : hand === 'R' ? 1 : 0;
    const pos = this.body.target(name, side || 1);
    if (name === 'top') pos.x = 0;
    pos.x += this.laneX;
    const t = this.T(beat);
    this.events.push({ type: 'orb', t, hand, kind: name, pos, note: this.noteAt(beat, name), ...extra });
    this.introduce('orb', t);
    if (hand === 'A') this.introduce('gold', t);
    if (name === 'high') this.introduce('high', t);
    if (extra.twist) this.introduce('twist', t);
  }
  pair(beat, name) {
    const n = this.noteAt(beat, name);
    this.orb(beat, 'L', name, { note: n && n - 12, alone: false }); this.orb(beat, 'R', name, { alone: false });
    this.introduce('both', this.T(beat));
  }

  // one bar of the melody as stars: high notes hang high, long notes take both arms, hands take turns
  tune(beat) {
    const seg = this.seg, c = this.ctx, b = barAt(seg, beat / 4), T = TUNE[seg.key];
    if (!b.notes.length) { P.widePulse.gen(this, beat); return; }
    const all = b.part.bars.flat().map((n) => n.midi + b.up), lo = Math.min(...all), hi = Math.max(...all);
    const every = (b.type === 'C' || b.type === 'B') && T.chorus ? T.chorus : T.every;
    let notes = b.notes.filter((n) => n.step % every === 0);
    // too many for the arms: let go of the short ones between the beats first
    const weight = (n) => (n.step % 8 === 0 ? 4 : n.step % 4 === 0 ? 2 : 0) + n.len / 8;
    while (notes.length > T.most) { const w = notes.reduce((a, n) => (weight(n) < weight(a) ? n : a)); notes = notes.filter((n) => n !== w); }
    for (const n of notes) {
      const at = beat + n.step / 4, h = clamp((n.midi - lo) / Math.max(1, hi - lo), 0, 0.999);
      let name = T.at[Math.floor(h * 4)];
      if (T.peak && n.midi >= hi - 2 && at - (c.peakAt ?? -99) >= 6) { name = T.peak; c.peakAt = at; }
      if (n.len >= 12 && at - (c.poseAt ?? -99) > 24) { this.gate(at, 2, h > 0.6 ? 'sky' : 'wing'); c.poseAt = at; continue; }
      if (n.len >= 8 || (n.len >= 6 && n.step === 0 && b.type === 'C')) { this.pair(at, name === 'front' ? 'wide' : name); continue; }
      c.side = -(c.side || 1);
      this.orb(at, c.side < 0 ? 'L' : 'R', name, { optional: n.step % 4 !== 0 });
    }
  }

  thread(beat, beats, hand, kind, path, loops, caption) {
    const t = this.T(beat);
    for (const h of hand === 'A' ? 'LR' : hand) this.busy[h] = beat + beats;
    this.events.push({ type: 'thread', t, t1: this.T(beat + beats), hand, kind, path, loops, lead: this.seg.barSec });
    this.introduce(caption || kind, t);
  }
  circle(beat, beats, hand, loops = 2, dir = 0, caption = 'thread', slow = false) {
    const b = this.body, s = hand === 'L' ? -1 : 1, lx = this.laneX;
    const d = dir || (this.rng.chance(0.5) ? 1 : -1);
    const r = b.reach * (slow ? 0.6 : 0.7), cx = b.shoulderHalf + 0.05, cy = b.shoulderY + 0.03, z = -0.3;
    const path = (u, out) => {
      const th = -Math.PI / 2 + d * TAU * loops * u;
      return out.set(lx + s * (cx + r * Math.cos(th)), cy + r * Math.sin(th), z);
    };
    this.thread(beat, beats, hand, 'circle', path, loops, caption === 'thread' ? 'thread' : caption);
  }
  rainbow(beat, beats, hand, reps = 2) {
    const b = this.body, s = hand === 'L' ? -1 : 1, lx = this.laneX, tmp = new THREE.Vector3();
    const path = (u, out) => {
      const p = (u * reps) % 1, tri = p < 0.5 ? p * 2 : 2 - p * 2;
      const e = -55 + 128 * (0.5 - 0.5 * Math.cos(Math.PI * tri));
      b.reachPoint(s, 34, e, 0.88, tmp);
      return out.set(tmp.x + lx, tmp.y, tmp.z);
    };
    this.thread(beat, beats, hand, 'rainbow', path, reps, 'rainbow');
  }
  infinity(beat, beats) {
    const b = this.body, lx = this.laneX;
    const a = b.shoulderHalf + b.reach * (b.backCare ? 0.32 : 0.42), h = 0.2, cy = b.shoulderY - 0.08, z = -0.4;
    const path = (u, out) => out.set(lx + a * Math.sin(TAU * u), cy + h * Math.sin(2 * TAU * u), z - 0.06 * Math.cos(TAU * u));
    this.thread(beat, beats, 'A', 'infinity', path, 1, 'infinity');
  }
  gate(beat, beats, pose, opts = {}) {
    const b = this.body, lx = this.laneX, t = this.T(beat);
    const hands = opts.hands || 'LR';
    const targets = {};
    for (const h of hands) {
      const side = h === 'L' ? -1 : 1;
      const p = b.pose(pose === 'bendL' || pose === 'bendR' ? 'bend' : pose, side);
      if (pose === 'bendR') p.x = -p.x;
      p.x += lx;
      targets[h] = p;
    }
    this.events.push({ type: 'gate', t, t1: this.T(beat + beats), pose, hands, targets, laneX: lx, long: !!opts.long });
    if (!opts.long) this.introduce(pose, t);
  }
  wall(beat) {
    const c = this.ctx;
    let next;
    if (c.lane === 0) next = this.rng.chance(0.5) ? -1 : 1;
    else next = this.rng.chance(0.7) ? 0 : -c.lane;
    if (c.lane !== 0 && next === -c.lane && c.laneW > 0.5) next = 0; // never a double-width jump with large steps
    this.wallTo(beat, next);
  }
  wallTo(beat, next) {
    const c = this.ctx, t = this.T(beat);
    this.events.push({ type: 'wall', t, from: c.lane, free: next, laneW: c.laneW });
    c.lane = next;
    c.moves++;
    this.introduce('step', t);
  }
  bar(beat) {
    const t = this.T(beat);
    this.events.push({ type: 'bar', t, depth: this.ctx.squatDepth, laneX: this.laneX });
    this.introduce('duck', t);
  }
  gaze(beat, beats) {
    const b = this.body, lx = this.laneX;
    const path = (u, out) => {
      const yaw = 34 * DEG * Math.sin(TAU * u), pitch = 14 * DEG * Math.sin(2 * TAU * u);
      return out.set(lx + 1.6 * Math.sin(yaw) * Math.cos(pitch), b.eyeY + 1.6 * Math.sin(pitch), -1.6 * Math.cos(yaw) * Math.cos(pitch));
    };
    this.events.push({ type: 'gaze', t: this.T(beat), t1: this.T(beat + beats), path });
  }
  caption(beat, en, text, sub, icon, dur = 3.8) { this.events.push({ type: 'caption', t: this.T(beat), dur, en, text, sub, icon }); }
}

// one phrase after another, skipping what this player should not do
const SWEEP = new Set(['circle', 'butterfly', 'rainbow', 'infinity', 'slow']);
function phrase(plan, first, g, last, beat) {
  let pool = Array.isArray(plan) ? plan : (first && plan.first) || plan.rest;
  if (g.tired('L', beat) || g.tired('R', beat)) pool = pool.filter((l) => !SWEEP.has(l[0]));   // not one sweep straight into another
  let line = g.rng.pick(pool);
  for (let i = 0; i < 6 && line === last && pool.length > 1; i++) line = g.rng.pick(pool);
  return line;
}
function fit(key, g) {
  const c = g.ctx;
  if (c.seated && (key === 'step' || key === 'stepWide')) return 'widePulse';
  if (key === 'duck' && (c.seated || !c.squatDepth)) return 'skyPress';
  if (c.backCare && key === 'twist' && g.rng.chance(0.5)) return 'yRaise';
  if (c.backCare && key === 'infinity' && g.rng.chance(0.4)) return 'rainbow';
  return key;
}

// ctx: { rng, body, lane, laneW, squatDepth, seated, backCare, quick, seen:Set, moves, tipIndex, last }
export function generateStage(seg, ctx) {
  const g = new Gen(seg, ctx);
  if (seg.key === 'cool') return genCool(g, seg, ctx);
  const lastBar = seg.bars - 1; // the final bar stays empty for the transition
  let sideBias = 0, sinceMove = 9, line = null;
  for (const s of seg.form) {
    const plan = PLAN[seg.key][s.type], end = Math.min(s.bar + s.n, lastBar);
    let bar = s.bar;
    // a word for the body, in the calmer parts
    if (seg.key !== 'warm' && (s.type === 'K' || s.type === 'V') && g.T(s.bar * 4) > (ctx.tipT ?? -9) + (s.type === 'K' ? 12 : 45) && g.T(s.bar * 4) > (ctx.talkUntil ?? -9)) {
      const [en, text, sub, icon] = HEALTH_TIPS[ctx.tipIndex++ % HEALTH_TIPS.length];
      g.caption(s.bar * 4, en, text, sub, icon);
      ctx.tipT = g.T(s.bar * 4); ctx.talkUntil = ctx.tipT + 4;
    }
    while (bar < end) {
      line = phrase(plan, (bar - s.bar) % 8 === 0, g, line, bar * 4);
      for (const want of line) {
        if (bar >= end) break;
        let key = fit(want, g);
        if (bar === lastBar - 1 && ctx.lane !== 0) key = 'home';  // back to the centre before the next stage
        else if (P[key].move && sinceMove < 2) key = 'tune';
        if (bar + P[key].bars > end - (end === lastBar && ctx.lane !== 0 ? 1 : 0)) key = key === 'home' ? key : 'tune';
        const p = P[key];
        let side = 0;
        if (p.sided) { side = sideBias > 0 ? -1 : sideBias < 0 ? 1 : (g.rng.chance(0.5) ? -1 : 1); sideBias += side; }
        p.gen(g, bar * 4, side);
        sinceMove = p.move ? 0 : sinceMove + p.bars;
        bar += p.bars;
      }
    }
  }
  g.events.sort((a, b) => a.t - b.t);
  return g.events;
}

function genCool(g, seg, ctx) {
  let beat = 4;
  for (const [kind, beats, en, text, sub, icon] of coolRoutine(ctx.quick, ctx.backCare)) {
    if (kind === 'rest') { beat += beats; continue; }
    g.caption(beat, en, text, sub || '', icon, Math.min(beats * seg.beatSec + 1.2, 9));
    const b0 = beat + 2;
    if (kind === 'crown') g.gate(b0, beats, 'crown', { long: true });
    else if (kind === 'crossR') g.gate(b0, beats, 'cross', { long: true, hands: 'R' });
    else if (kind === 'crossL') g.gate(b0, beats, 'cross', { long: true, hands: 'L' });
    else if (kind === 'wing') g.gate(b0, beats, 'wing', { long: true });
    else if (kind === 'bendL') g.gate(b0, beats, 'bendL', { long: true });
    else if (kind === 'bendR') g.gate(b0, beats, 'bendR', { long: true });
    else if (kind === 'gaze') g.gaze(b0, beats);
    else if (kind === 'slowCircle') { g.circle(b0, beats, 'L', 1, 1, 'none', true); g.circle(b0, beats, 'R', 1, 1, 'none', true); }
    beat = b0 + beats;
  }
  g.events.sort((a, b) => a.t - b.t);
  return g.events;
}
