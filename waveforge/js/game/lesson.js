// js/game/lesson.js — the first half minute with a new weapon (pure): the song the player picked is already playing, a
// few slow notes come on its bars, and a ghost of the right movement shows where the hand goes.
//
// Four bars make a phrase: the ghost plays the note alone · the player's turn · the player's other hand · a breath.
// A phrase that was missed twice comes once more, with a word about what went wrong; then the lesson moves on anyway.
// The notes are written while the song runs (GameSession.addNote); a Bot per phrase moves the ghost and plays the
// first note of it (main.js gives the session the ghost's weapons while demoAt() is true, else the player's).
//
// Events: 'say' { text, tone: 'say'|'good'|'fix' } · 'turn' { who: 'ghost'|'you' } · 'steps' { done, total } · 'done' {}
import { Emitter } from '../core/events.js';
import { DIR, DIFFICULTIES } from '../core/constants.js';
import { normalizeLoadout, kindForHand } from '../core/weapons.js';
import { Bot } from './bot.js';

const SPEED = 6.5;             // m/s: slower than the easiest chart
const LEAD = 2.1;              // s a note is in sight
const UNIT = [1.25, 2.5];      // s between two notes: a bar, or half of a very slow one, or two of a fast one
const TRIES = 2;
const HOLD = 1.15;             // s before a note at which the ghost takes its place
const { N, S, E, W, ANY } = DIR;

/**
 * What each weapon teaches: a sentence per way of playing (vr, mouse, finger) and the note it goes with, for the right
 * hand (`flip`: what the left hand gets instead of the same direction).
 */
export const LESSONS = Object.freeze({
  blade: [
    { say: ['白い矢じりの向きへ、すぱっと斬る', '矢じりの向きへ、マウスをさっと動かす', '矢じりの向きへ、指でさっとはらう'], x: 2, y: 1, dir: S },
    { say: ['上向きなら、下からすくい上げる', '上向きなら、下から上へ', '上向きなら、下から上へ'], x: 2, y: 1, dir: N },
    { say: ['白い丸は、どっちから斬ってもOK', '白い丸は、どっちから斬ってもOK', '白い丸は、どっちから斬ってもOK'], x: 3, y: 2, dir: ANY },
  ],
  staff: [
    { say: ['両手で一本。右の刃で、右の色を斬る', '矢じりの向きへ、マウスをさっと動かす', '矢じりの向きへ、指でさっとはらう'], x: 3, y: 1, dir: S },
    { say: ['上向きなら、刃を下から回し上げる', '上向きなら、下から上へ', '上向きなら、下から上へ'], x: 3, y: 1, dir: N },
  ],
  hammer: [
    { say: ['ふりかぶって、思いきり叩く', '重なる瞬間に、ねらってクリック', '重なる瞬間に、ポンとタップ'], x: 2, y: 1, dir: S },
    { say: ['速くふるほど、高得点', '音にぴったり合うほど、高得点', '音にぴったり合うほど、高得点'], x: 2, y: 0, dir: S },
  ],
  gauntlet: [
    { say: ['◎は、まっすぐ打ちぬく', '重なる瞬間に、ねらってクリック', '重なる瞬間に、ポンとタップ'], x: 2, y: 1, dir: ANY },
    { say: ['横向きの矢印は、外からフック', '矢印がついていても、同じでOK', '矢印がついていても、同じでOK'], x: 3, y: 1, dir: W, flip: E },
    { say: ['上向きは、下からアッパー', null, null], x: 2, y: 0, dir: N },
  ],
  blaster: [
    { say: ['ねらって、輪が重なったらトリガー', 'ねらって、輪が重なったらクリック', '輪が重なったら、的をタップ'], x: 2, y: 1, dir: ANY },
    { say: ['音にぴったり合うほど、高得点', '音にぴったり合うほど、高得点', '音にぴったり合うほど、高得点'], x: 3, y: 2, dir: ANY },
  ],
  shield: [
    { say: ['飛んでくる弾を、盾のおもてで受ける', 'マウスで盾を動かして、弾を受ける', '指で盾を動かして、弾を受ける'], x: 2, y: 1, dir: ANY },
    { say: ['受ける瞬間、ぐっと押し出すと高得点', '受ける瞬間にクリックすると、高得点', '来たところをタップしても受けられる'], x: 3, y: 1, dir: ANY },
  ],
});
const FIX = {                   // what to say about a note that went wrong: vr, mouse, finger
  direction: ['おしい、向きがちがう。矢じりの先へ'],
  speed: ['もっといきおいよく！'],
  hand: ['色の合うほうの手で'],
  facing: ['盾のおもてを、弾に向けて'],
  miss: ['だいじょうぶ、もう一回', '枠にぴったり重なる瞬間をねらって', '枠にぴったり重なる瞬間をねらって'],
};
const GOOD = ['いいね！', 'その調子！', 'ばっちり！'];
const END = 'いい感じ。じゃあ、曲へ！';

/** Which weapons of a loadout still have their first lesson ahead: `seen` is settings.hintsSeen, `how` 'vr'|'mouse'|'touch'. */
export function unseenWeapons(loadout, seen, how) {
  const l = normalizeLoadout(loadout), key = (w) => (how === 'vr' ? w : `pointer:${w}`);
  return [...new Set([l.right, l.left])].filter((w) => !(seen && seen[key(w)]));
}
/** settings.hintsSeen with these weapons marked. */
export function markSeen(seen, weapons, how) {
  const out = { ...seen };
  for (const w of weapons) out[how === 'vr' ? w : `pointer:${w}`] = 1;
  return out;
}

/**
 * Where in the song the lesson plays and on which times: from the first part that has a beat to it (energy ≥ 0.5) with
 * 45 s left, on its bars. A song without usable beats gets an even grid of 1.9 s.
 * @returns {{from: number, at: (i: number) => number}} `at(i)`: song time of unit i ≥ 0 (goes on past the end)
 */
export function lessonGrid(analysis) {
  const a = analysis || {}, beats = Array.isArray(a.beats) ? a.beats : [], dur = a.duration || 0;
  const bars = (Array.isArray(a.downbeats) ? a.downbeats : []).map((i) => beats[i]).filter(Number.isFinite);
  let from = 0;
  for (const s of a.sections || []) if (s.energy >= 0.5 && s.t0 + 45 < dur) { from = s.t0; break; }
  let i0 = bars.findIndex((t) => t >= from - 0.05);
  if (bars.length < 4 || i0 < 0 || i0 > bars.length - 3) i0 = -1;
  const len = i0 < 0 ? 1.9 : (bars[Math.min(bars.length - 1, i0 + 8)] - bars[i0]) / (Math.min(bars.length - 1, i0 + 8) - i0);
  const every = len < UNIT[0] ? Math.ceil(UNIT[0] / len) : 1, split = len > UNIT[1] ? Math.ceil(len / UNIT[1]) : 1;
  const bar = (k) => (i0 < 0 ? from + k * len : i0 + k < bars.length ? bars[i0 + k] : bars[bars.length - 1] + (i0 + k - bars.length + 1) * len);
  const at = (i) => {
    const u = i * every / split, k = Math.floor(u), f = u - k;
    return f > 0 ? bar(k) + f * (bar(k + 1) - bar(k)) : bar(k);
  };
  return { from: Math.max(0, bar(0)), at };
}

export class Lesson extends Emitter {
  /**
   * @param {{analysis: object, loadout: object, weapons: string[], how: 'vr'|'mouse'|'touch', eyeHeight?: number,
   *   bladeTiltDeg?: number, noteShape?: string}} opts weapons: the ones to teach (the hands holding others rest)
   */
  constructor({ analysis, loadout, weapons, how = 'vr', eyeHeight, bladeTiltDeg = 0, noteShape = 'cube' }) {
    super();
    this.loadout = normalizeLoadout(loadout);
    this.how = Math.max(0, ['vr', 'mouse', 'touch'].indexOf(how));
    this._bot = { eyeHeight, bladeTiltDeg, noteShape };
    this.grid = lessonGrid(analysis);
    /** An empty chart for the GameSession; the notes are added as the lesson goes. */
    this.chart = { ...DIFFICULTIES[0], version: 1, difficulty: 'easy', loadout: this.loadout, speed: SPEED, lead: LEAD, duration: 1e6, notes: [], beads: [], walls: [], mines: [], events: [], stats: {} };
    this.phrases = [];
    for (const w of weapons) {
      const l = this.loadout, both = l.left === l.right, hand = l.right === w ? 1 : 0;
      const list = (LESSONS[w] || []).filter((p) => p.say[this.how]).slice(0, both ? 3 : 2);
      for (const p of list) this.phrases.push({ ...p, weapon: w, hands: both ? [1, 0] : [hand, hand], tries: 0 });
    }
    /** Every note of the lesson so far: { t, hand, demo, done } */
    this.notes = [];
    this.index = -1;
    this.unit = 1;             // the grid unit at which the next phrase starts
    this.over = false;
    /** @type {Bot|null} the ghost of the running phrase */
    this.bot = null;
    this._turn = '';
    this._why = '';
    this._good = 0;
    this._spare = 3;             // repeats in the whole lesson
    this._endAt = Infinity;
    this._repeatAt = Infinity;   // when a repeated phrase says its sentence again
  }

  /** Follow what happens to the lesson's notes. */
  bind(session) {
    this.session = session;
    const mark = (ok, why) => (x) => {
      const n = this.notes.find((q) => !q.done && Math.abs(q.t - x.entity.t) < 1e-6);
      if (!n) return;
      n.done = true; n.ok = ok;
      if (n.demo) return;
      if (ok) { this.emit('say', { text: GOOD[this._good++ % GOOD.length], tone: 'good' }); return; }
      this._why = why || x.reason;
      const f = FIX[this._why] || FIX.miss;
      this.emit('say', { text: f[this.how] || f[0], tone: 'fix' });
    };
    this._offs = [session.on('hit', mark(true)), session.on('bad', mark(false)), session.on('miss', mark(false, 'miss'))];
  }

  dispose() { for (const off of this._offs || []) off(); this._offs = []; }

  /** How many seconds before `grid.from` the clock should start, so that the first note flies its whole way. */
  get delay() { return Math.max(1.6, LEAD + 1.4 - (this.grid.at(this.unit) - this.grid.from)); }

  /** Is it the ghost's note that is due around song time t? */
  demoAt(t) {
    let best = null;
    for (const n of this.notes) if (!best || Math.abs(n.t - t) < Math.abs(best.t - t)) best = n;
    return !!best && best.demo;
  }

  /** Once a frame, before the session's update. */
  update(now, dt) {
    if (this.over) return;
    const last = this.notes[this.notes.length - 1];
    if (!last || (this._endAt === Infinity && now > last.t + 0.3)) this._next();
    if (now >= this._repeatAt) { this._repeatAt = Infinity; this.emit('say', { text: this.phrases[this.index].say[this.how], tone: 'say' }); }
    if (now >= this._endAt) { this.over = true; this.emit('done', {}); return; }
    if (this.bot) this.bot.update(this._ghostTime(now), dt);
    const demo = this.demoAt(now), first = this.notes.find((n) => n.t > now - 0.25);
    const who = first ? (first.demo ? 'ghost' : 'you') : demo ? 'ghost' : 'you';
    if (who !== this._turn) { this._turn = who; this.emit('turn', { who }); }
  }

  /** The ghost is in place early and holds the start of its stroke, so that the player sees where a hand has to be. */
  _ghostTime(now) {
    const n = this.notes.find((q) => q.t > now);
    if (!n || n.t - now > HOLD) return now;
    const actor = this.bot._actors.find((a) => a.type === 'staff' || a.hand === n.hand);
    const st = actor && actor.strokes && actor.strokes.find((q) => Math.abs(q.t - n.t) < 1e-6);
    return Math.max(now, st ? st.t0 : n.t - 0.1);
  }

  /** How clearly the ghost of a hand shows (0..1): strong while it plays alone, fainter while it accompanies. */
  ghost(hand, now) {
    let a = 0;
    for (const n of this.notes) {
      if (n.hand !== hand && this.loadout.left !== 'staff') continue;
      const d = n.t - now, k = d > 0 ? 1 - Math.max(0, d - HOLD + 0.3) / 0.3 : 1 - Math.max(0, -d - 0.2) / 0.25;
      if (k > 0) a = Math.max(a, Math.min(1, k) * (n.demo ? 1 : n.tries ? 0.75 : 0.55));
    }
    return a;
  }

  /** The next phrase, or the same one again when nobody hit it. */
  _next() {
    let p = this.phrases[this.index];
    if (p) {
      const mine = this.notes.slice(-2);
      const again = !mine.some((n) => n.ok) && ++p.tries < TRIES && this._spare-- > 0;
      if (!again) p = null;
    }
    if (!p) {
      p = this.phrases[++this.index];
      this.emit('steps', { done: this.index, total: this.phrases.length });
      if (!p) { this.emit('say', { text: END, tone: 'good' }); this._endAt = this.notes.length ? this.notes[this.notes.length - 1].t + 1.7 : 0; return; }
      this.emit('say', { text: p.say[this.how], tone: 'say' });
    }
    const u = this.unit, seq = [];
    if (p.tries) this._repeatAt = this.grid.at(u) - 1.5;
    [p.hands[0], ...p.hands].forEach((hand, i) => {
      const left = hand === 0;
      seq.push({ t: this.grid.at(u + i), hand, demo: i === 0, tries: p.tries, done: false, ok: false, kind: kindForHand(this.loadout, hand),
        x: left ? 3 - p.x : p.x, y: p.y, dir: left && p.flip !== undefined ? p.flip : p.dir, strength: 0.7, src: 'beat' });
    });
    this.unit = u + 4;
    this.notes.push(...seq);
    for (const n of seq) if (this.session) this.session.addNote(n);
    this.bot = new Bot({ chart: { ...this.chart, notes: seq }, ...this._bot });
  }
}
