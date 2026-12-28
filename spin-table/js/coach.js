// js/coach.js — how the friendly rally grows with you (no drawing, no saving: the game does both).
// While you keep it up the ball comes a little faster and wider (warmth 1 … 5, and further while one long rally
// lasts); when it keeps breaking off it cools down. After a rally it knows what to say — why the last ball missed,
// how far the record is — and now and then asks something: less help when half of your balls would have landed
// without it (or the rally was very long), a match when you are steady, more help when nothing works.
export const HELP = [[0, 'なし'], [0.25, '少し'], [0.5, '中'], [1, '強']];
export const helpName = (a) => HELP.reduce((b, h) => (Math.abs(h[0] - a) < Math.abs(b[0] - a) ? h : b))[1];
const WARM_AFTER = 7;             // your balls in one rally before it warms up a step

export class Coach {
  /** saved: { best, warmth } from the last time */
  constructor(saved = {}) {
    this.best = Math.max(0, Math.floor(Number(saved.best) || 0));
    this.warmth = Math.min(5, Math.max(1, Math.floor(Number(saved.warmth) || 1)));
    this.start = this.warmth;
    this.cold = 0;                // short rallies in a row
    this.lost = 0;                // … in which none of your balls landed
    this.quiet = 1;               // rallies to go before the next question
    this.reset();
  }
  reset() { this.count = 0; this.mine = 0; this.own = 0; this.since = 0; }
  get saved() { return { best: this.best, warmth: this.warmth }; }

  /** a ball landed (who struck it, whether the assist had to help). True when the rally just warmed up. */
  good(who, helped) {
    this.count++;
    if (who !== 'p') return false;
    this.mine++; this.since++;
    if (!helped) this.own++;
    if (this.since < WARM_AFTER || this.warmth >= 14) return false;
    this.since = 0; this.warmth++;
    return true;
  }
  /**
   * The rally broke off. why: 'net' | 'long' | 'wide' | 'missed' | 'edge' | null, assist: the setting now.
   * Returns { count, mine, own, record (a new best), left (balls to the record), ask: 'less' | 'more' | 'match' | null, tip }.
   */
  end(why, assist) {
    const { count, mine, own } = this;
    const before = this.best, record = count > before && count >= 4;
    if (count > before) this.best = count;
    if (mine < 2) this.cold++; else this.cold = 0;
    if (mine < 1) this.lost++; else this.lost = 0;
    // the next one starts a step cooler than this one ended, or cooler still after two quick ends
    const cooled = this.cold >= 2 && this.warmth > 1;
    if (cooled) { this.warmth--; this.cold = 0; } else if (this.warmth > this.start) this.warmth = Math.min(5, this.warmth - 1);
    this.start = this.warmth;
    let ask = null;
    if (--this.quiet < 0) {
      if (this.lost >= 3 && assist < 1) ask = 'more';
      else if (assist > 0 && mine >= 8 && (own >= mine * 0.5 || mine >= 25)) ask = 'less';
      else if (mine >= 12) ask = 'match';
      if (ask) { this.quiet = 3; this.lost = 0; }
    }
    this.reset();
    return { count, mine, own, record, left: before - count, ask, cooled, tip: TIPS[why] || null };
  }
}
/** what a setting means, in a few words */
export const helpMeans = (a) => (a <= 0 ? 'ここからは、自分の力だけ' : a < 0.4 ? 'おしい球だけ、助けるね' : a < 0.8 ? '少しずれても、入るよ' : '大きくずれても、入るよ');
/** the next setting down or up */
export const lessHelp = (a) => HELP.map((h) => h[0]).filter((h) => h < a - 1e-6).pop() ?? 0;
export const moreHelp = (a) => HELP.map((h) => h[0]).find((h) => h > a + 1e-6) ?? 1;

const TIPS = {
  net: 'もう少し、下から上へ',
  long: '強すぎたかも。かるくで大丈夫',
  wide: 'ハルのほうへ、まっすぐ',
  missed: 'ボールをよく見て、体の前で',
  edge: 'ラケットのまん中に当ててみよう',
};
