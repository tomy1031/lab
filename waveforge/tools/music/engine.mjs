// tools/music/engine.mjs — sequencer, mixer and mastering chain of the WAVEFORGE offline synth.
// A song module builds a `Song` (tracks, sections, patterns, automation); `renderSong` turns it into mastered
// 48 kHz stereo audio plus the ground-truth `Analysis` (js/core/types.js). See README.md for the song format.
import { makeRng, hashString } from '../../js/core/rng.js';
import { SR, dbToGain, gainToDb, clamp, Noise, Biquad, SVF, saturate, chorus, pingPong, reverb, compress, softClip, limit, loudness, truePeak } from './dsp.mjs';
import { note, progression, chordAt, voiceLead, parseSeq } from './theory.mjs';
export * as inst from './voices.mjs';
export * from './theory.mjs';

const VEL = { X: 1, x: 0.8, o: 0.6, g: 0.35 };
const LABELS = ['intro', 'verse', 'chorus', 'bridge', 'break', 'drop', 'build', 'outro'];
const AC = 64;                                    // automation control rate (samples)

/** A song under construction: metadata, tracks, sections, events and the ground truth collected while sequencing. */
export class Song {
  /**
   * meta: { id, title, genre, bpm, meter = 4, swing = 0 (0..0.5: delay of the off 16ths, in 16ths), key = 'a',
   *         scale = 'minor', seed = 1, t0 = 0.1 (s of silence before bar 1), tail = 3 (s of ring-out), env, hue, artist }
   */
  constructor(meta) {
    this.meta = { meter: 4, swing: 0, key: 'a', scale: 'minor', seed: 1, t0: 0.1, tail: 3, artist: 'WAVEFORGE', env: 'nebula', hue: 200, ...meta };
    this.spb = 60 / this.meta.bpm;
    this.tracks = new Map(); this.sections = []; this.beats = 0; this.onsets = []; this.melody = [];
    this.rng = makeRng(`${this.meta.id}:${this.meta.seed}`);
    this.fx = {
      reverb: { time: 2.2, damp: 0.45, size: 1, predelay: 0.02, gain: 1, hp: 250, lp: 9000, duck: 0.3 },
      delay: { beats: 0.75, feedback: 0.4, lp: 4500, hp: 350, gain: 1, toReverb: 0.2, duck: 0.3 },
      duck: { attack: 0.004, hold: 0.05, release: 0.2, curve: 2 },
      master: { lufs: -14, ceiling: -2, glue: { threshold: -10, ratio: 2, knee: 6, attack: 0.03, release: 0.25 }, clipKnee: 0.75, clipMax: 1.2, monoBelow: 130 },
    };
  }
  /** Override bus / master settings: setFx({ reverb: { time: 3 }, master: { lufs: -14 } }). */
  setFx(o) { for (const k of Object.keys(o)) Object.assign(this.fx[k], o[k]); return this; }
  /**
   * Add a track. mix: { gain dB, pan −1..1, rev / dly (send levels 0..1), duck 0..1 (sidechain depth), sidechain (true: its
   * hits trigger the ducking — the kick), gt 'kick'|'snare'|'hat'|'perc' (its hits are ground-truth onsets), choke (group
   * name: a hit cuts the ringing hit before it), eq [[type, Hz, q, dB], …], hp Hz, lp Hz, drive, chorus (true | options), width }
   */
  track(name, instrument, mix = {}) {
    this.tracks.set(name, { name, inst: instrument, mix: { gain: 0, pan: 0, rev: 0, dly: 0, duck: 0, ...mix }, events: [], autos: {} });
    return name;
  }
  /** Seconds of a song position in beats. */
  time(beat) { return this.meta.t0 + beat * this.spb; }
  /** Append a section. o: { bars, label (an AnalysisSection label), energy 0..1 }; fn(sec) fills it. */
  section(name, o, fn) {
    if (!LABELS.includes(o.label)) throw new Error(`section "${name}": label must be one of ${LABELS.join(' ')}`);
    const sec = new Section(this, name, o.bars, this.beats);
    this.sections.push({ name, label: o.label, energy: o.energy, beat0: this.beats, bars: o.bars });
    if (fn) fn(sec);
    this.beats += o.bars * this.meta.meter;
    return this;
  }
}

/** One section while it is being filled; all beat positions are relative to its start. */
class Section {
  constructor(song, name, bars, beat0) { this.song = song; this.name = name; this.bars = bars; this.beat0 = beat0; this.beats = bars * song.meta.meter; }
  _add(track, beat, durBeats, pitch, vel, x = {}) {
    const s = this.song, tr = s.tracks.get(track);
    if (!tr) throw new Error(`unknown track "${track}"`);
    let ab = this.beat0 + beat;
    if (s.meta.swing && Math.abs(((ab * 4) % 2) - 1) < 1e-6) ab += s.meta.swing * 0.25;
    const t = s.time(ab), dur = durBeats * s.spb, pan = clamp(x.pan ?? 0, -1, 1);
    vel = clamp(vel, 0.02, 1);
    tr.events.push({ t, dur, pitch, vel, pan });
    if (tr.mix.gt) s.onsets.push({ t, beat: ab, track, type: tr.mix.gt, strength: vel, pan: clamp(tr.mix.pan + pan, -1, 1) });
    if (x.lead) s.melody.push({ t, beat: ab, track, dur, pitch: pitch + 12 * (tr.inst.oct || 0), strength: vel, vocal: x.vocal ?? (tr.inst.vocal ? 1 : 0) });
  }
  _human(h) { return 1 + (this.song.rng() - 0.5) * 2 * h; }
  /**
   * Step pattern (drums). Characters: X accent · x normal · o soft · g ghost · . or - rest; spaces and | are ignored.
   * The string repeats over the range. o: { bars [from, to) within the section, step (beats per character, 0.25),
   * vel (scale), pitch (MIDI or an array cycled per hit, e.g. toms), pan (number or array), dur (beats), human (0.06) }
   */
  hits(track, pattern, o = {}) {
    const meter = this.song.meta.meter, step = o.step ?? 0.25, [b0, b1] = o.bars ?? [0, this.bars];
    const pat = pattern.replace(/[\s|]/g, ''), n = Math.round((b1 - b0) * meter / step);
    for (let i = 0, k = 0; i < n; i++) {
      const v = VEL[pat[i % pat.length]];
      if (!v) continue;
      const pitch = Array.isArray(o.pitch) ? o.pitch[k % o.pitch.length] : o.pitch, pan = Array.isArray(o.pan) ? o.pan[k % o.pan.length] : o.pan;
      this._add(track, b0 * meter + i * step, o.dur ?? step, pitch != null ? note(pitch) : undefined, v * (o.vel ?? 1) * this._human(o.human ?? 0.06), { pan });
      k++;
    }
    return this;
  }
  /** One event (crash, impact, riser …). o: { dur (beats), vel, pitch, pan }. */
  hit(track, beat, o = {}) { this._add(track, beat, o.dur ?? 1, o.pitch != null ? note(o.pitch) : undefined, o.vel ?? 0.9, { pan: o.pan }); return this; }
  /**
   * Notes: a mini-notation string (theory.mjs → parseSeq) or [[beat, beats, pitch, vel?], …].
   * o: { at (beat offset), rep (repeats), len (beats of one repeat; default: the sequence rounded up to whole bars),
   *      oct (octave of scale degrees / chord roots, 4), prog (progression for R T F S tokens), fold, transpose, vel, gate
   *      (0.92; fraction of each duration that sounds), human (0.05), pan, lead (true: ground-truth melody), vocal }
   */
  notes(track, seq, o = {}) {
    const s = this.song, { meter, key, scale } = s.meta, at = o.at ?? 0, prog = o.prog ? progression(o.prog, meter) : null;
    const parse = (off) => (typeof seq === 'string'
      ? parseSeq(seq, { key, scale, oct: o.oct ?? 4, meter, fold: o.fold, chordAt: prog ? (b) => chordAt(prog, off + b) : null })
      : Object.assign(seq.map(([beat, dur, pitch, vel]) => ({ beat, dur, pitch: note(pitch), vel: vel ?? 0.8 })), { len: Math.max(...seq.map((q) => q[0] + q[1])) }));
    let list = parse(at);
    const len = o.len ?? Math.max(meter, Math.ceil(list.len / meter - 1e-9) * meter);
    for (let r = 0; r < (o.rep ?? 1); r++) {
      if (r && prog) list = parse(at + r * len);
      for (const nt of list) {
        const beat = at + r * len + nt.beat;
        if (beat >= this.beats - 1e-9) continue;
        this._add(track, beat, nt.tie ? nt.dur + 0.04 : nt.dur * (o.gate ?? 0.92), nt.pitch + (o.transpose ?? 0),
          nt.vel * (o.vel ?? 1) * this._human(o.human ?? 0.05), { lead: o.lead, vocal: o.vocal, pan: o.pan });
      }
    }
    return this;
  }
  /**
   * Chords of a progression ("Am F C G", "Am:2 F:2 …"), repeated to the end of the section.
   * o: { at, rep, oct (4), voicing 'lead' (folded around `center`, smooth) | 'root', center (MIDI), rhythm (step pattern for
   *      stabs; none = sustained), step (0.25), dur (beats of a stab), gate (0.98), vel (0.8), strum (beats between notes), human }
   */
  chords(track, prog, o = {}) {
    const meter = this.song.meta.meter, P = progression(prog, meter, o.oct ?? 4), at = o.at ?? 0, step = o.step ?? 0.25;
    const rep = o.rep ?? Math.ceil((this.beats - at) / P.len - 1e-9), pat = o.rhythm ? o.rhythm.replace(/[\s|]/g, '') : null;
    for (let r = 0, si = 0; r < rep; r++) for (const c of P) {
      const ns = o.voicing === 'root' ? c.chord.notes : voiceLead(c.chord.notes, o.center ?? 12 * ((o.oct ?? 4) + 1) + 4), b0 = at + r * P.len + c.beat;
      const put = (b, d, v) => { if (b < this.beats - 1e-9) ns.forEach((p, k) => this._add(track, b + k * (o.strum ?? 0), d, p, v * (o.vel ?? 0.8) * this._human(o.human ?? 0.04), {})); };
      if (!pat) { put(b0, Math.min(c.beats, this.beats - b0) * (o.gate ?? 0.98), 1); continue; }
      for (let i = 0; i < Math.round(c.beats / step); i++, si++) { const v = VEL[pat[si % pat.length]]; if (v) put(b0 + i * step, o.dur ?? step * 0.8, v); }
    }
    return this;
  }
  /**
   * Arpeggio over a progression. o: { at, bars [from, to), rate (beats per note, 0.25), pattern 'up'|'down'|'updown' or an
   * array of indices into the chord notes (wrapping upwards by octaves), octaves (1), oct (4), voicing, center, gate (0.6),
   * vel, accent (step pattern of velocities; rests are skipped), human, lead, pan (number or array cycled per note) }
   */
  arp(track, prog, o = {}) {
    const meter = this.song.meta.meter, P = progression(prog, meter, o.oct ?? 4), rate = o.rate ?? 0.25;
    const [b0, b1] = (o.bars ?? [0, this.bars]).map((b) => b * meter), at = o.at ?? 0, acc = (o.accent ?? 'x').replace(/[\s|]/g, '');
    let last = null, k = 0;
    for (let i = 0; b0 + at + i * rate < b1 - 1e-9; i++) {
      const b = b0 + at + i * rate, c = chordAt(P, b - b0 - at);
      if (c !== last) { last = c; k = 0; }
      const base = o.voicing === 'root' ? c.chord.notes : voiceLead(c.chord.notes, o.center ?? 12 * ((o.oct ?? 4) + 1) + 4);
      const pool = []; for (let oc = 0; oc < (o.octaves ?? 1); oc++) for (const p of base) pool.push(p + 12 * oc);
      const pt = o.pattern ?? 'up', L = pool.length;
      let idx = k % L, up = 0;
      if (Array.isArray(pt)) { idx = pt[k % pt.length]; up = Math.floor(idx / L); idx = ((idx % L) + L) % L; }
      else if (pt === 'down') idx = L - 1 - (k % L);
      else if (pt === 'updown') { const m = k % Math.max(1, 2 * L - 2); idx = m < L ? m : 2 * L - 2 - m; }
      const v = VEL[acc[i % acc.length]];
      k++;
      if (!v) continue;
      const pan = Array.isArray(o.pan) ? o.pan[i % o.pan.length] : o.pan;
      this._add(track, b, rate * (o.gate ?? 0.6), pool[idx] + 12 * up, v * (o.vel ?? 0.8) * this._human(o.human ?? 0.05), { lead: o.lead, pan });
    }
    return this;
  }
  /**
   * Automation breakpoints [[beat, value], …] (beats relative to the section): linear between the points of one call,
   * held before the first / after the last point and between calls (a new call starts with a jump).
   * param: 'cut' (octaves added to the synth voice's filter cutoff) · 'gain' (dB) · 'lp' / 'hp' (Hz, a filter on the whole track)
   */
  auto(track, param, points) {
    const tr = this.song.tracks.get(track);
    if (!tr) throw new Error(`unknown track "${track}"`);
    const list = (tr.autos[param] ??= []), last = list[list.length - 1];
    if (last && this.beat0 + points[0][0] > last[0]) list.push([this.beat0 + points[0][0] - 1e-4, last[1]]);   // hold between calls
    for (const [b, v] of points) list.push([this.beat0 + b, v]);
    return this;
  }
}

function autoCurve(points, N, song, log) {
  const n = Math.ceil(N / AC) + 1, out = new Float32Array(n), pts = [...points].sort((a, b) => a[0] - b[0]), f = log ? Math.log : (x) => x, g = log ? Math.exp : (x) => x;
  let k = 0;
  for (let c = 0; c < n; c++) {
    const beat = (c * AC / SR - song.meta.t0) / song.spb;
    while (k < pts.length - 1 && pts[k + 1][0] <= beat) k++;
    if (beat <= pts[0][0]) out[c] = pts[0][1];
    else if (k >= pts.length - 1) out[c] = pts[pts.length - 1][1];
    else { const [b0, v0] = pts[k], [b1, v1] = pts[k + 1]; out[c] = g(f(v0) + (f(v1) - f(v0)) * (beat - b0) / (b1 - b0)); }
  }
  return out;
}
/** Value of an automation point list at a beat (linear between points, held outside). */
function autoAt(points, beat) {
  const pts = [...points].sort((a, b) => a[0] - b[0]);
  if (beat <= pts[0][0]) return pts[0][1];
  for (let k = 1; k < pts.length; k++) if (beat < pts[k][0]) return pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * (beat - pts[k - 1][0]) / (pts[k][0] - pts[k - 1][0]);
  return pts[pts.length - 1][1];
}
const dbStr = (x) => (x <= 0 ? '-inf' : gainToDb(x).toFixed(1));

/**
 * Render a song. Returns { L, R, N, duration, analysis, stats, report (text), remaster(masterOptions), mix: { L, R } (before the master) }.
 * `remaster` runs only the mastering chain again on the stored mix (used to trim loudness / ceiling after encoding).
 */
export function renderSong(song) {
  const { meta, spb, fx } = song, N = Math.ceil((meta.t0 + song.beats * spb + meta.tail) * SR), lines = [];
  const mixL = new Float32Array(N), mixR = new Float32Array(N), revL = new Float32Array(N), revR = new Float32Array(N);
  const dlyL = new Float32Array(N), dlyR = new Float32Array(N), tL = new Float32Array(N), tR = new Float32Array(N), duck = new Float32Array(N);
  const beatAt = (i) => (i / SR - meta.t0) / spb, zero = () => 0;

  // sidechain envelope from the tracks flagged `sidechain`
  const dk = fx.duck, an = Math.round(dk.attack * SR), hn = Math.round(dk.hold * SR), rn = Math.round(dk.release * SR);
  for (const tr of song.tracks.values()) if (tr.mix.sidechain) for (const ev of tr.events) {
    const i0 = Math.round(ev.t * SR), d = Math.min(1, ev.vel * 1.25);
    for (let k = 0; k < an + hn + rn && i0 + k < N; k++) {
      const v = d * (k < an ? k / an : k < an + hn ? 1 : Math.pow(1 - (k - an - hn) / rn, dk.curve));
      if (v > duck[i0 + k]) duck[i0 + k] = v;
    }
  }
  // choke groups: a hit shortens the hit before it
  const groups = {};
  for (const tr of song.tracks.values()) if (tr.mix.choke) (groups[tr.mix.choke] ??= []).push(...tr.events);
  for (const evs of Object.values(groups)) {
    evs.sort((a, b) => a.t - b.t);
    for (let i = 0; i < evs.length; i++) {
      let j = i + 1; while (j < evs.length && evs[j].t <= evs[i].t + 1e-6) j++;
      if (j < evs.length && evs[j].t - evs[i].t < 1.5) { evs[i].dur = evs[j].t - evs[i].t; evs[i].choke = true; }
    }
  }

  let plo = 0, phi = N;
  for (const tr of song.tracks.values()) {
    const { inst, mix } = tr;
    if (!inst || mix.mute || !tr.events.length) continue;
    tL.fill(0, plo, phi); tR.fill(0, plo, phi);
    const cutArr = tr.autos.cut ? autoCurve(tr.autos.cut, N, song, false) : null;
    const ctx = { L: tL, R: tR, lo: N, hi: 0, noise: new Noise(hashString(`${meta.id}:${meta.seed}:${tr.name}`)), beatAt, spb,
      cut: cutArr ? (i) => cutArr[Math.min(cutArr.length - 1, i >> 6)] : zero };
    const evs = [...tr.events].sort((a, b) => a.t - b.t);
    if (inst.mono) {
      let cur = null;
      const flush = () => { if (cur) { cur.gate = cur.end - cur.i0; inst.render(ctx, cur); } };
      for (const ev of evs) {
        const i0 = Math.round(ev.t * SR), d = Math.max(1, Math.round(ev.dur * SR));
        if (cur && i0 <= cur.end + 240) { cur.notes.push({ off: i0 - cur.i0, pitch: ev.pitch, vel: ev.vel, dur: d }); cur.end = Math.max(cur.end, i0 + d); }
        else { flush(); cur = { i0, end: i0 + d, vel: ev.vel, pan: ev.pan, pitch: ev.pitch, dur: ev.dur, notes: [{ off: 0, pitch: ev.pitch, vel: ev.vel, dur: d }] }; }
      }
      flush();
    } else {
      for (const ev of evs) {
        const i0 = Math.round(ev.t * SR), d = Math.max(1, Math.round(ev.dur * SR));
        if (i0 < N) inst.render(ctx, { i0, vel: ev.vel, pan: ev.pan, pitch: ev.pitch, dur: ev.dur, choke: ev.choke, gate: d, notes: [{ off: 0, pitch: ev.pitch, vel: ev.vel, dur: d }] });
      }
    }
    const lo = ctx.lo, hi = Math.min(N, ctx.hi + (mix.chorus || tr.autos.lp || tr.autos.hp ? 4800 : 480));
    plo = lo; phi = hi;
    if (hi <= lo) continue;
    for (const [type, f, q, g] of mix.eq ?? []) { new Biquad(type, f, q ?? 0.7071, g ?? 0).run(tL, lo, hi); new Biquad(type, f, q ?? 0.7071, g ?? 0).run(tR, lo, hi); }
    if (mix.hp) { new Biquad('hp', mix.hp).run(tL, lo, hi); new Biquad('hp', mix.hp).run(tR, lo, hi); }
    if (mix.lp) { new Biquad('lp', mix.lp).run(tL, lo, hi); new Biquad('lp', mix.lp).run(tR, lo, hi); }
    if (mix.drive) { saturate(tL, lo, hi, mix.drive); saturate(tR, lo, hi, mix.drive); }
    if (mix.chorus) chorus(tL, tR, lo, hi, mix.chorus === true ? {} : mix.chorus);
    for (const kind of ['lp', 'hp']) if (tr.autos[kind]) {
      const arr = autoCurve(tr.autos[kind], N, song, true), fl = new SVF(), fr = new SVF();
      for (let i = lo; i < hi; i++) {
        if ((i & 63) === 0 || i === lo) { fl.set(arr[i >> 6], 0.75); fr.set(arr[i >> 6], 0.75); }
        if (kind === 'lp') { tL[i] = fl.lp(tL[i]); tR[i] = fr.lp(tR[i]); } else { tL[i] = fl.hp(tL[i]); tR[i] = fr.hp(tR[i]); }
      }
    }
    if (mix.width != null) for (let i = lo; i < hi; i++) { const m = (tL[i] + tR[i]) * 0.5, s = (tL[i] - tR[i]) * 0.5 * mix.width; tL[i] = m + s; tR[i] = m - s; }
    const g = dbToGain(mix.gain), gl = g * Math.min(1, 1 - mix.pan), gr = g * Math.min(1, 1 + mix.pan), rev = mix.rev, dly = mix.dly, da = mix.duck;
    const gArr = tr.autos.gain ? autoCurve(tr.autos.gain, N, song, false).map((d) => dbToGain(d)) : null;
    let pk = 0, sq = 0;
    for (let i = lo; i < hi; i++) {
      let a = 1 - da * duck[i];
      if (gArr) { const c = i >> 6; a *= gArr[c] + (gArr[c + 1] - gArr[c]) * ((i & 63) / 64); }
      const l = tL[i] * gl * a, r = tR[i] * gr * a;
      mixL[i] += l; mixR[i] += r;
      if (rev) { revL[i] += l * rev; revR[i] += r * rev; }
      if (dly) { dlyL[i] += l * dly; dlyR[i] += r * dly; }
      const m = Math.max(Math.abs(l), Math.abs(r)); if (m > pk) pk = m; sq += l * l + r * r;
    }
    lines.push(`  ${tr.name.padEnd(10)} ${String(tr.events.length).padStart(5)} ev  peak ${dbStr(pk).padStart(6)} dB  rms ${dbStr(Math.sqrt(sq / (2 * (hi - lo)))).padStart(6)} dB  (${((hi - lo) / SR).toFixed(0)} s active)`);
  }
  // buses
  tL.fill(0); tR.fill(0);
  pingPong(dlyL, dlyR, tL, tR, N, { ...fx.delay, time: fx.delay.beats * spb, gain: 1 });
  for (let i = 0; i < N; i++) {
    const a = (1 - fx.delay.duck * duck[i]) * fx.delay.gain;
    mixL[i] += tL[i] * a; mixR[i] += tR[i] * a; revL[i] += tL[i] * fx.delay.toReverb; revR[i] += tR[i] * fx.delay.toReverb;
  }
  for (const b of [revL, revR]) { new Biquad('hp', fx.reverb.hp).run(b); new Biquad('lp', fx.reverb.lp).run(b); }
  tL.fill(0); tR.fill(0);
  reverb(revL, revR, tL, tR, N, { ...fx.reverb, gain: 1 });
  for (let i = 0; i < N; i++) { const a = (1 - fx.reverb.duck * duck[i]) * fx.reverb.gain; mixL[i] += tL[i] * a; mixR[i] += tR[i] * a; }

  const finish = (mo) => {
    const m = master(mixL, mixR, N, { ...fx.master, ...mo });
    const fo = Math.min(N, Math.round(0.4 * SR));
    for (let i = 0; i < fo; i++) { const w = 0.5 - 0.5 * Math.cos(Math.PI * i / fo); m.L[N - 1 - i] *= w; m.R[N - 1 - i] *= w; }
    const tp = truePeak(m.L, m.R, N), ld = loudness(m.L, m.R, N);
    const stats = { ...m.stats, lufs: ld.lufs, samplePeakDb: gainToDb(tp.sample), truePeakDb: gainToDb(tp.truePeak), duration: N / SR };
    const analysis = buildAnalysis(song, N, m.L, m.R);
    const secs = analysis.sections.map((s, i) => {
      const a = Math.floor(s.t0 * 10), b = Math.max(a + 1, Math.floor(s.t1 * 10));
      let e = 0; for (let k = a; k < b && k < ld.e.length; k++) e += ld.e[k];
      return `  ${song.sections[i].name.padEnd(10)} ${s.label.padEnd(7)} ${s.t0.toFixed(2).padStart(7)}–${s.t1.toFixed(2).padEnd(7)} energy ${s.energy.toFixed(2)}  ${(-0.691 + 10 * Math.log10(e / (b - a) + 1e-30)).toFixed(1)} LUFS`;
    });
    const report = ['tracks (post-fader, before the master):', ...lines, 'sections (after the master):', ...secs].join('\n');
    return { L: m.L, R: m.R, N, duration: N / SR, analysis, stats, report };
  };
  return { ...finish({}), remaster: finish, mix: { L: mixL, R: mixR } };
}

/**
 * Mastering chain on a copy of the mix: 24 Hz high-pass, mono below `monoBelow`, glue compression (at a normalised
 * level), then gain → soft clip → look-ahead limiter, with the gain iterated until the integrated loudness hits `lufs`.
 * o: { lufs, ceiling (dBFS sample peak), glue {…compress options}, clipKnee, clipMax (× ceiling), monoBelow Hz }
 */
export function master(preL, preR, N, o = {}) {
  const { lufs = -14, ceiling = -2, glue = {}, clipKnee = 0.75, clipMax = 1.2, monoBelow = 130 } = o;
  const bL = Float32Array.from(preL), bR = Float32Array.from(preR), side = new Float32Array(N);
  new Biquad('hp', 24).run(bL); new Biquad('hp', 24).run(bR);
  for (let i = 0; i < N; i++) side[i] = (bL[i] - bR[i]) * 0.5;
  new Biquad('hp', monoBelow).run(side);
  for (let i = 0; i < N; i++) { const m = (bL[i] + bR[i]) * 0.5; bL[i] = m + side[i]; bR[i] = m - side[i]; }
  const l0 = loudness(bL, bR, N).lufs, g0 = Number.isFinite(l0) ? dbToGain(-18 - l0) : 1;
  for (let i = 0; i < N; i++) { bL[i] *= g0; bR[i] *= g0; }
  const glueGr = compress(bL, bR, N, glue);
  const ceil = dbToGain(ceiling), L = new Float32Array(N), R = new Float32Array(N);
  let g = dbToGain(lufs - loudness(bL, bR, N).lufs), limGr = 0, lu = 0;
  if (!Number.isFinite(g)) g = 1;
  for (let it = 0; it < 8; it++) {
    for (let i = 0; i < N; i++) { L[i] = bL[i] * g; R[i] = bR[i] * g; }
    softClip(L, R, N, ceil * clipKnee, ceil * clipMax);
    limGr = limit(L, R, N, ceil, 0.005, 0.12);
    lu = loudness(L, R, N).lufs;
    if (!Number.isFinite(lu) || Math.abs(lufs - lu) < 0.03) break;
    g *= dbToGain(lufs - lu);
  }
  return { L, R, stats: { lufs: lu, glueGrDb: glueGr, limiterGrDb: limGr, mixLufs: l0 } };
}

function buildAnalysis(song, N, L, R) {
  const { meta, spb } = song, duration = N / SR, r4 = (x) => Math.round(x * 1e4) / 1e4, r3 = (x) => Math.round(x * 1e3) / 1e3;
  const beats = []; for (let i = 0; meta.t0 + i * spb < duration; i++) beats.push(r4(meta.t0 + i * spb));
  const downbeats = []; for (let i = 0; i < beats.length; i += meta.meter) downbeats.push(i);
  // a hit's strength is its velocity as it sounds: gain automation (a snare-roll crescendo) counts (amplitude = velocity^1.5)
  const eff = (e) => { const g = song.tracks.get(e.track).autos.gain; return g ? Math.min(1.25, e.strength * Math.pow(10, autoAt(g, e.beat) / 30)) : e.strength; };
  const raw = song.onsets.map((o) => ({ t: o.t, type: o.type, strength: eff(o), pan: o.pan })).sort((a, b) => a.t - b.t || a.type.localeCompare(b.type)), onsets = [], last = {}, max = {};
  for (const o of raw) {                               // layered hits of one type (snare + clap) are one onset
    const p = last[o.type];
    if (p && o.t - p.t < 0.012) { if (o.strength > p.strength) { p.strength = o.strength; p.pan = o.pan; } continue; }
    const c = { ...o }; onsets.push(c); last[o.type] = c;
  }
  for (const o of onsets) max[o.type] = Math.max(max[o.type] || 0, o.strength);
  const melody = [...song.melody].sort((a, b) => a.t - b.t).map((m) => ({ t: r4(m.t), dur: r4(m.dur), pitch: m.pitch, strength: r3(Math.min(1, eff(m))), vocal: m.vocal }));
  const sections = song.sections.map((s, i) => ({
    t0: i === 0 ? 0 : r4(song.time(s.beat0)), t1: i === song.sections.length - 1 ? r4(duration) : r4(song.time(song.sections[i + 1].beat0)),
    energy: s.energy, label: s.label }));
  const step = 0.25, hop = step * SR, values = [];
  for (let a = 0; a < N; a += hop) { let s = 0; const b = Math.min(N, a + hop); for (let i = a; i < b; i++) { const m = (L[i] + R[i]) * 0.5; s += m * m; } values.push(Math.sqrt(s / (b - a))); }
  const vm = Math.max(...values, 1e-9);
  return { version: 1, duration: r4(duration), bpm: meta.bpm, bpmConfidence: 1, beats, downbeats, meter: meta.meter,
    onsets: onsets.map((o) => ({ t: r4(o.t), type: o.type, strength: Math.max(0.001, r3(o.strength / max[o.type])), pan: r3(o.pan) })),
    melody, sections, energy: { step, values: values.map((v) => r3(v / vm)) } };
}
