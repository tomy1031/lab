// js/session.js — レッスンを 進める。ひと休み・つぎへ・まえへ が いつでも できる
import { PRACTICE, postureOf } from './data/blocks.js';
import { ease } from './rig.js';
class Stop extends Error {}
const IDS = (p) => p.beats.flatMap((b) => [b.s, ...Object.values(b.at || {}), ...Object.values(b.out || {}), ...(b.h1 ? ['z32'] : []), ...(b.cue ? ['in1', 'in2', 'out1', 'out2'] : [])]).filter(Boolean);

export class Session {
  constructor(app) { this.app = app; this.breath = { phase: null, v: 0, on: false }; this.waits = []; this.paused = false; this.run = 0; }
  get T() { return this.app.teacher; } get S() { return this.app.sound; }
  // ── 時間：止まっている 間は 進まない
  tick(dt) { if (this.paused) return; this.time = (this.time || 0) + dt; for (const w of [...this.waits]) { w.left -= dt; w.on?.(1 - Math.max(0, w.left) / w.all); if (w.left <= 0) { this.waits.splice(this.waits.indexOf(w), 1); w.ok(); } } }
  wait(s, on) { const r = this.run; if (s <= 0) return Promise.resolve(); return new Promise((ok, ng) => { this.waits.push({ left: s, all: s, on, ok: () => (r === this.run ? ok() : ng(new Stop())), ng }); }); }
  cut() { this.run++; const w = this.waits; this.waits = []; this.T.lin = false; for (const x of w) x.ng(new Stop()); this.S.hush(); this.breath.phase = null; this.breath.on = false; }
  check(r) { if (r !== this.run) throw new Stop(); }
  async speak(id) { const r = this.run; this.app.caption(id); const m = await this.S.say(id); this.check(r); return m; }

  /** c: js/data/programs.js の compose が 作った レッスン */
  async start(c) {
    this.course = c; const T = this.T; this.cut(); this.paused = false; this.active = true; this.part = 0; this.time = 0; this.total = c.sec; this.jump = null;
    this.S.preload([...new Set(c.parts.slice(0, 2).flatMap(IDS))]);
    for (this.part = 0; this.part < c.parts.length;) {
      let p = c.parts[this.part]; this.at0 = this.time; if (c.parts[this.part + 1]) this.S.preload([...new Set(IDS(c.parts[this.part + 1]))]);
      if (this.jumped) { this.jumped = false; p = { ...p, beats: p.make(T.name).filter((b) => b.s !== 't06') }; this.S.preload([...new Set(IDS(p))]); }   // とばした ときは、いまの 姿勢から つなぎなおす
      this.app.onPart(p, this.part, c);
      try { await this.play(p, this.run); this.part++; } catch (e) { if (!(e instanceof Stop)) throw e; if (this.jump === 'end') { this.active = false; return false; } if (this.jump === null) return false; this.part = Math.max(0, this.part + this.jump); this.jump = null; this.jumped = true; }
    }
    this.breath.phase = null; this.active = false; this.app.onDone(c, this.time); return true;
  }
  /** 全体の どこまで 来たか（0〜1） */
  get progress() { const c = this.course, p = c?.parts[this.part]; return p ? Math.min(1, (p.t0 + Math.min(p.sec, this.time - (this.at0 || 0))) / c.sec) : c ? 1 : 0; }
  /** ならびの 途中の ポーズに もう いる ときは、その つぎから */
  way(p) { if (!Array.isArray(p)) return p; const i = p.lastIndexOf(this.T.name); return i >= 0 && i < p.length - 1 ? p.slice(i + 1) : p; }
  async play(p, r) {
    const T = this.T; T.setLook(p.look, p.turn || 0); T.dim = !!p.dim; T.eyesTo = p.dim ? 1 : 0; this.palms = p.palms || null;
    for (const b of p.beats) {
      this.check(r); if (b.turn !== undefined) T.turn = b.turn;
      if (b.s) { const t0 = this.time; const m = await this.speak(b.s); this.check(r); if (b.p) { await this.wait(b.d || .35); this.check(r); T.pose(this.way(b.p), b.t); } await m.end; this.check(r); await this.resumeGate(); this.check(r); const left = b.p ? b.t + .5 + Math.max(0, (b.d || 0) - .35) - (this.time - t0) : 0; await this.wait(Math.max(left, 0) + .75); this.app.captionOff(); }
      else if (b.b) await this.breathe(b, r);
      else if (b.cal) { T.turn = p.turn || 0; this.app.calibrate(); }
      else await this.wait(b.w);
    }
  }
  async resumeGate() { while (this.paused) await this.wait(.05); }
  async breathe(b, r) {
    const T = this.T, B = this.breath, tell = (id) => this.speak(id).catch(() => {}); B.on = !b.free; T.lin = !!b.lin; T.ringTo = b.still ? .55 : b.free ? .25 : 1; T.showLabel = !b.still && !b.eyes && !b.free; if (b.eyes) T.eyesTo = 1; if (b.still) this.app.quiet(true);
    for (let n = 0; n < b.b; n++) {
      const cue = n < (b.cue || 0), line = b.at?.[n], out = b.out?.[n], [pi, po] = b.seq ? b.seq[n % b.seq.length] : [b.pi, b.po];
      if (pi) T.pose(this.way(pi), b.i * .96); if (cue) tell(n % 2 || b.i < 5 ? 'in2' : 'in1'); else if (line) tell(line); else if (n) this.app.captionOff();
      B.phase = b.free ? null : 'in'; await this.wait(b.i, (k) => { B.v = ease(k); B.k = k; }); this.check(r);
      if (b.h1) { B.phase = 'hold'; if (cue) tell('z32'); await this.wait(b.h1); this.check(r); }
      if (po) T.pose(this.way(po), b.o * .94); if (cue) tell(n % 2 || b.o < 5 ? 'out2' : 'out1'); else if (out) tell(out);
      B.phase = b.free ? null : 'out'; await this.wait(b.o, (k) => { B.v = 1 - ease(k); B.k = k; }); this.check(r);
      if (b.h2) { B.phase = 'hold'; if (cue) tell('z32'); await this.wait(b.h2); this.check(r); }
    }
    B.phase = null; B.on = false; T.lin = false; this.app.captionOff(); if (this.S.speaking) await this.S.speaking.end; this.check(r); if (b.eyes) T.eyesTo = 0; if (b.still) this.app.quiet(false); await this.wait(.4);
  }
  pause(on = !this.paused) { if (!this.active || this.paused === on) return; this.paused = on; if (on) { this.S.ctx?.suspend && this.app.softPause(true); } else this.app.softPause(false); }
  skip(d) { if (!this.active) return; if (this.paused) this.pause(false); if (typeof this.jump === 'number') d += this.jump; this.jump = d; const n = this.part + d; if (n >= this.course.parts.length) { this.jump = 'end'; this.cut(); this.app.onDone(this.course, this.time); return; } this.cut(); this.cutFixed = true; }
  stop() { this.jump = 'end'; this.active = false; this.practice = null; this.paused = false; this.cut(); this.app.captionOff(); this.T.dim = false; this.T.eyesTo = 0; this.T.ringTo = 0; this.T.setLook(null); this.palms = null; }

  // ── ポーズを ひとつずつ
  async loop(id) {
    this.stop(); const P = this.practice = PRACTICE.find((x) => x.id === id), r = this.run, T = this.T; T.setLook(P.look, P.turn || 0); this.palms = P.palms || null; if (T.name !== P.base) { if (postureOf(T.name) !== postureOf(P.base)) T.travel({ pos: T.home, pose: P.base, turn: P.turn || 0 }); else T.pose(P.base, 3); }
    try { await this.wait(3); this.check(r); this.S.preload(P.say); let i = 0; const B = this.breath; T.ringTo = 1; T.showLabel = true; const L = [...P.say];
      for (;;) { this.check(r); const inn = i % 2 === 0; if (L.length && inn) this.speak(L.shift()).catch(() => {}); else if (inn && !this.S.speaking) this.app.captionOff(); const f = P.fast ? .42 : 1; T.pose(this.way(P.seq[i % P.seq.length]), (inn ? 4.2 : 5.6) * f); B.on = !P.fast; T.showLabel = !P.fast; B.phase = P.fast ? null : inn ? 'in' : 'out'; await this.wait((inn ? 4.5 : 6) * f, (k) => { B.v = inn ? ease(k) : 1 - ease(k); }); i++; } } catch (e) { if (!(e instanceof Stop)) throw e; }
  }
}
export { PRACTICE };
