// engine/audio/player.js — the band: plays a compiled score (score.js) with the notes of the bank, a little ahead of the clock.
import { INSTRUMENTS } from './instruments.js';
import { compile } from './score.js';
import { SONGS } from './songs.js';

const RING = new Set(['glock', 'celesta', 'musicbox', 'marimba', 'roneat', 'roneatLow', 'kong', 'pan', 'tubular', 'harp', 'timpani', 'tomtom', 'bellsyn']); // struck things ring on
const zone = (I, m) => I.z.reduce((a, z) => (Math.abs(z - m) < Math.abs(a - m) ? z : a), I.z[0]);
export const score = (id) => compile(SONGS[id], id);
// every sample a tune needs, also a semitone higher for the last lap
export function samples(id) {
  const S = score(id), set = new Set([`r:${S.room.sec || 1.2}:${S.room.dark || 0}`]);
  for (const o of S.notes) { const T = S.tracks[o.k], I = INSTRUMENTS[T.inst]; if (I.fixed) set.add(`i:${T.inst}:60`); else for (const up of S.loop < 0 ? [0, 1, -2, 2] : [0, 1]) set.add(`i:${T.inst}:${zone(I, o.m + S.key + up)}`); }
  return [...set];
}

export class Tune {
  // calm: only the quiet voices of the introduction, round and round (before the start) · last: the faster, higher version of the last lap
  constructor(ctx, bank, out, id, { calm = false, last = false, at = 0, when = 0, vol = 1, key = null } = {}) {
    this.ctx = ctx; this.bank = bank; this.id = id; this.calm = calm; this.last = last;
    const S = this.S = score(id); this.key = (key ?? S.key) + (last ? 1 : 0); this.spb = 60 / (S.bpm * (last ? 1.13 : 1)); this.level = { sp: 0, first: 0, fin: last ? 1 : 0 }; this.gates = { sp: [], first: [], fin: [] };
    const g = this.out = ctx.createGain(); this.vol = vol * S.gain * (calm ? S.calm : 1); g.gain.value = this.vol; g.connect(out);
    const rev = ctx.createConvolver(), rg = ctx.createGain(); rg.gain.value = 0.9; rev.normalize = false; rev.connect(rg); rg.connect(g); this.rev = rev;
    const rk = `r:${S.room.sec || 1.2}:${S.room.dark || 0}`; bank.need([rk], true).then(() => { const e = bank.get(rk); if (e && !this.dead) rev.buffer = e.buf; });
    const echo = ctx.createDelay(2), back = ctx.createGain(), tone = ctx.createBiquadFilter(); echo.delayTime.value = Math.min(1.9, S.echo * this.spb); back.gain.value = 0.34; tone.type = 'lowpass'; tone.frequency.value = 3200;
    echo.connect(tone); tone.connect(back); back.connect(echo); tone.connect(g);
    const used = new Set(S.notes.map((o) => o.k));
    this.ch = S.tracks.map((T, k) => {
      if (!used.has(k) || (calm && !T.calm)) return null;
      const a = ctx.createGain(); a.gain.value = T.v ?? 0.5; let n = a;
      if (T.layer) { const l = ctx.createGain(); l.gain.value = this.level[T.layer]; this.gates[T.layer].push(l.gain); n.connect(l); n = l; }
      if (T.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = T.pan; n.connect(p); n = p; }
      n.connect(g); for (const [amt, to] of [[T.send, rev], [T.echo, echo]]) if (amt) { const s = ctx.createGain(); s.gain.value = amt; n.connect(s); s.connect(to); }
      return a;
    });
    this.ends = []; this.t0 = when || ctx.currentTime; this.from(calm ? 0 : at, when || ctx.currentTime + 0.06);
  }
  from(beat, when) { this.base = when - beat * this.spb; const N = this.S.notes; let i = 0; while (i < N.length && N[i].t < beat - 1e-6) i++; this.i = i; }
  beat(now = this.ctx.currentTime) { return (now - this.base) / this.spb; }
  layer(name, on) { if (this.level[name] === on || (name === 'fin')) return; this.level[name] = on; for (const p of this.gates[name]) p.setTargetAtTime(on, this.ctx.currentTime, on ? 0.35 : 0.8); }
  // hand over everything that is due before now + ahead
  tick(ahead, now = this.ctx.currentTime) {
    if (this.dead || this.held !== undefined) return;
    const { S, spb } = this, N = S.notes;
    for (;;) {
      if (this.i >= N.length || (this.calm && N[this.i].t >= S.loop - 1e-6)) {
        if (S.loop < 0) { if (now > this.base + S.length * spb + 1.5) this.stop(0.3); return; }
        const a = this.calm ? 0 : S.loop, b = this.calm ? S.loop : S.length; this.base += (b - a) * spb; this.i = this.calm ? 0 : S.first; this.round = (this.round || 0) + 1;
      }
      const o = N[this.i], t = this.base + o.t * spb; if (t > now + ahead) return;
      this.i++; if (t > now - 0.04) this.note(o, Math.max(now, t));
    }
  }
  note(o, t) {
    const a = this.ch[o.k]; if (!a) return; const T = this.S.tracks[o.k], I = INSTRUMENTS[T.inst];
    if (T.layer && this.level[T.layer] < 0.02) return;
    while (this.ends.length && this.ends[0] < t) this.ends.shift();
    if (this.ends.length > 70 && (T.v ?? 0.5) < 0.4) return; // too many voices: the figures give way
    const m = I.fixed ? 60 : o.m + this.key, z = I.fixed ? 60 : zone(I, m), e = this.bank.get(`i:${T.inst}:${z}`); if (!e) return;
    const { ctx } = this, s = ctx.createBufferSource(), g = ctx.createGain(), rate = 2 ** ((m - z) / 12) * (I.fixed ? 1 + (Math.random() - 0.5) * 0.02 : 1); s.buffer = e.buf; s.playbackRate.value = rate;
    const late = I.fixed ? 0 : Math.random() * 0.007, at = t + late, len = e.buf.duration / rate, d = o.d * this.spb; let end = len;
    g.gain.setValueAtTime(o.v, at);
    if (I.loop) { s.loop = true; s.loopStart = I.loop[0]; s.loopEnd = I.loop[1]; end = Infinity; }
    if (!I.fixed && !RING.has(T.inst) && d < end) { g.gain.setTargetAtTime(0, at + d * 0.97, I.rel / 3); end = d + I.rel * 2.2; }
    s.connect(g); g.connect(a); s.start(at); if (end < len || I.loop) s.stop(at + end);
    const E = at + Math.min(end, 9); let j = this.ends.length; while (j && this.ends[j - 1] > E) j--; this.ends.splice(j, 0, E); this.count = (this.count || 0) + 1;
  }
  hold(on) {
    const t = this.ctx.currentTime, p = this.out.gain;
    if (on && this.held === undefined) { this.held = Math.max(0, this.beat(t)); p.cancelScheduledValues(t); p.setTargetAtTime(0, t, 0.05); }
    else if (!on && this.held !== undefined) { const b = this.held, end = this.S.length, lo = Math.max(0, this.S.loop); this.held = undefined; this.from(b >= end ? lo + (b - end) % (end - lo) : b, t + 0.25); p.cancelScheduledValues(t); p.setTargetAtTime(this.vol, t + 0.2, 0.06); }
  }
  stop(fade = 0.4) {
    if (this.dead) return; this.dead = true; const t = this.ctx.currentTime, p = this.out.gain; p.cancelScheduledValues(t); p.setTargetAtTime(0, t, fade / 4);
    setTimeout(() => { try { this.out.disconnect(); this.rev.disconnect(); } catch { /* closed */ } }, fade * 1000 + 400);
  }
}
