// timeline.js — stage definitions and the tempo map (a list of segments, one per stage).
// Song time 0 is the downbeat of the first stage. Every segment starts on a bar line.
import { makeForm, formBars } from './score.js';

// the music of each stage is in score.js; approach = seconds a star is in the air
export const STAGES = {
  warm: { name: 'FIRST LIGHT', sub: 'WARM-UP', bpm: 92, approach: 2.6, palette: 'dawn' },
  lake: { name: 'STARLIT LAKE', sub: 'STAGE 1', bpm: 104, approach: 2.3, palette: 'lake' },
  river: { name: 'METEOR STREAM', sub: 'STAGE 2', bpm: 110, approach: 2.1, palette: 'river' },
  meteor: { name: 'STARFALL', sub: 'STAGE 3', bpm: 118, approach: 1.9, palette: 'meteor' },
  aurora: { name: 'AURORA RUSH', sub: 'FINAL STAGE', bpm: 126, approach: 1.75, palette: 'aurora' },
  cool: { name: 'STARGAZE', sub: 'COOL-DOWN', bpm: 76, approach: 3.2, palette: 'cool' },
  menu: { name: 'menu', sub: '', bpm: 70, approach: 3, palette: 'lake' },
};

// [stage, song form] — cool-down length comes from its fixed routine (see chart.js)
export const MODES = {
  journey: { label: 'JOURNEY', chip: '12 MIN', note: 'じっくりフルコース', icon: 'route', plan: [['warm', 'long'], ['lake', 'long'], ['river', 'long'], ['meteor', 'long'], ['aurora', 'long'], ['cool', '']] },
  quick: { label: 'QUICK', chip: '6 MIN', note: '仕事の合間にサクッと', icon: 'bolt', plan: [['warm', 'short'], ['lake', 'short'], ['river', 'short'], ['meteor', 'short'], ['aurora', 'short'], ['cool', '']] },
  endless: { label: 'ENDLESS', chip: '∞', note: '好きなだけ、ずっと', icon: 'infinity', plan: [['warm', 'short']] },
};
const ENDLESS_LOOP = ['lake', 'river', 'meteor', 'aurora'];

export class Timeline {
  constructor() { this.segs = []; this.loop = 0; }

  get end() { return this.segs.length ? this.segs[this.segs.length - 1].t1 : 0; }
  get last() { return this.segs[this.segs.length - 1]; }

  add(stageKey, form, { bars = 0, bpm = 0 } = {}) {
    const st = STAGES[stageKey];
    const tempo = bpm || st.bpm;
    const beatSec = 60 / tempo;
    const barSec = beatSec * 4;
    if (!bars) bars = formBars(stageKey, form);
    const t0 = this.end;
    const seg = {
      index: this.segs.length, key: stageKey, stage: st, bpm: tempo, beatSec, barSec, bars, form: makeForm(stageKey, form, bars),
      t0, t1: t0 + bars * barSec, generated: false, loop: this.loop,
    };
    this.segs.push(seg);
    return seg;
  }

  // endless mode: next stage of the loop, a little faster every lap
  addEndless() {
    const n = this.segs.filter((s) => s.key !== 'warm' && s.key !== 'cool').length;
    const key = ENDLESS_LOOP[n % ENDLESS_LOOP.length];
    this.loop = Math.floor(n / ENDLESS_LOOP.length);
    const bpm = Math.min(140, STAGES[key].bpm + this.loop * 6);
    return this.add(key, 'loop', { bpm });
  }

  at(t) {
    const s = this.segs;
    for (let i = s.length - 1; i >= 0; i--) if (t >= s[i].t0) return s[i];
    return s[0];
  }
  // the section of the song playing at t: { type: 'I'|'V'|'B'|'C'|'K'|'O', bar, n, … }
  section(seg, t) {
    const bar = Math.max(0, Math.floor((t - seg.t0) / seg.barSec)), f = seg.form;
    let k = 0;
    while (k < f.length - 1 && bar >= f[k + 1].bar) k++;
    return f[k];
  }

  beatIn(seg, t) { return (t - seg.t0) / seg.beatSec; }
  time(seg, beat) { return seg.t0 + beat * seg.beatSec; }

  // cut the timeline at the first bar line at least `leadBars` bars after t, dropping later segments
  cutAfter(t, leadBars = 1) {
    const seg = this.at(t);
    const bar = Math.floor((t - seg.t0) / seg.barSec) + 1 + leadBars;
    seg.bars = Math.min(seg.bars, Math.max(1, bar));
    seg.t1 = seg.t0 + seg.bars * seg.barSec;
    this.segs.length = seg.index + 1;
    return seg.t1;
  }
}
