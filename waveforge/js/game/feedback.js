// js/game/feedback.js — answers what happens in a run with sound and vibration (the picture is the views' job).
//
// Timing of the hit sounds. The session runs on DISPLAY time (song time heard now + rig.displayLead): a hit judged in
// this frame happens, for the player, when the frame is seen, `lead` s from now. A sound started now is heard
// `audio.soundDelay` (= output latency + calibration offset) from now. So a hit's sound is delayed by
//   delay = clamp(max(0, −timingError) + lead − soundDelay, 0, MAX_SOUND_DELAY)
// — an early hit is heard ON the note's beat as far as possible, a late one at once (haptics are always at once).
// Demo-bot play (the hit time is known in advance): every note / bead sound is scheduled ahead on the audio clock
// (audio.delayFor(note.t)) a little before it is due, so it is heard exactly at note.t; the on-hit sound is then
// skipped for that entity. Every layer of a hit (spark, thump, chime) shares the hit sound's delay.
//
// Feel. The swing decides the response: hitStrength() (0 = a graze, 1 = a hard, clean hit) scales the hit sound's
// level over HIT_DB_RANGE dB, adds the bright `spark` layer, the hammer's `thump`, and the haptic strength and length
// (the views scale their debris with the same curve). A miss muffles the music for a moment (settings.missMuffle,
// AudioEngine.muffle()). Combo milestones (25, 50, 100, 200 …) play a rising shimmer and pulse the world
// (onMilestone). With settings.tunedHits and a confident key (js/audio/key.js), each hit adds the `chime` layer on
// the pentatonic degree nearest to the melody at the note's time. Nothing here allocates per hit.
import { kindForHand, WEAPONS, weaponForHand } from '../core/weapons.js';
import { HitTuning } from '../audio/key.js';

const HIT_SOUND = { slash: 'slash', smash: 'smash', punch: 'punch', guard: 'guard', shot: 'shot_hit' };
const PERFECT_SOUND = { slash: 'slash_perfect', smash: 'smash_perfect', punch: 'punch_perfect', guard: 'guard_perfect', shot: 'shot_perfect' };
/** [intensity, milliseconds] of the controller pulse for a full-strength hit of each kind. */
const HIT_PULSE = { slash: [0.75, 30], smash: [1.0, 70], punch: [0.95, 45], guard: [0.85, 50], shot: [0.4, 20] };
/** Speed (m/s) at which a moving weapon starts to whoosh, by kind (kinds not listed are silent). */
const SWING_SPEED = { slash: 6.5, smash: 5.0, punch: 3.2 };
/** MIDI note the `milestone` sample is rendered on (its root). */
const MILESTONE_MIDI = 84;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** An early hit's sound is held back at most this long (s). */
export const MAX_SOUND_DELAY = 0.12;
/** Demo play: a sound is scheduled when the heard song time passes t − soundDelay − PRESCHEDULE_MARGIN − 1.5 frames. */
export const PRESCHEDULE_MARGIN = 0.03;

// ---------------------------------------------------------------------------------------------------------------
// Feel curves (pure; tests/sfx.mjs checks them)
// ---------------------------------------------------------------------------------------------------------------

/** Level range (dB) of the hit sound from a graze (strength 0) to a full hit (1). */
export const HIT_DB_RANGE = 4;

/**
 * How hard and clean a hit was, 0..1. Melee kinds: half the quality (timing, centring), half the swing power.
 * Guard: its quality (0.6 … 1) stretched to 0..1. Shot (or no power): the quality.
 * @param {string} kind @param {number} quality 0..1 @param {number} [power] 0..1 (HitInfo.power)
 */
export function hitStrength(kind, quality, power) {
  const q = clamp(Number.isFinite(quality) ? quality : 0.5, 0, 1);
  if (kind === 'guard') return clamp((q - 0.6) / 0.4, 0, 1);
  if (!Number.isFinite(power)) return q;
  return clamp(0.5 * q + 0.5 * clamp(power, 0, 1), 0, 1);
}
/** Gain of the hit sound: −HIT_DB_RANGE dB at strength 0 (still clearly audible), 0 dB at 1. */
export function hitGain(s) { return Math.pow(10, (-HIT_DB_RANGE * (1 - clamp(s, 0, 1))) / 20); }
/** Gain of the bright `spark` layer: none for weak hits, rising from strength 0.3. */
export function sparkGain(s) { return s <= 0.3 ? 0 : 0.55 * Math.pow((Math.min(1, s) - 0.3) / 0.7, 1.3); }
/** Gain of the hammer's `thump` (smash only, strength > 0.5). */
export function thumpGain(kind, s) { return kind === 'smash' && s > 0.5 ? 0.35 + 0.65 * (Math.min(1, s) - 0.5) / 0.5 : 0; }
/** Gain of the tuned `chime` layer (kept modest). */
export function chimeGain(s) { return 0.2 + 0.15 * clamp(s, 0, 1); }
/** Controller pulse of a hit into `out` = [intensity 0..1, ms]: stronger and longer for a strong hit. */
export function hitPulse(kind, s, perfect, out) {
  const P = HIT_PULSE[kind] || HIT_PULSE.slash, i = P[0], ms = P[1];
  s = clamp(s, 0, 1);
  out[0] = Math.min(1, i * (perfect ? 1 : 0.85) * (0.5 + 0.5 * s));
  out[1] = Math.round(ms * (0.7 + 0.6 * s));
  return out;
}
/** Debris / sparks of a hit view: [count ×, speed ×, spread ×] (spread < 1 = tighter along the cut / swing). */
export function debrisScale(s, out) {
  s = clamp(s, 0, 1);
  out[0] = 0.65 + 0.7 * s;
  out[1] = 0.7 + 0.6 * s;
  out[2] = 1.25 - 0.5 * s;
  return out;
}
/** True for the combos that play the milestone shimmer: 25, 50, 100, then every 100. */
export function isMilestone(combo) { return combo === 25 || combo === 50 || (combo >= 100 && combo % 100 === 0); }

const _pulse = [0, 0];

export class Feedback {
  /**
   * @param {{audio: import('../audio/engine.js').AudioEngine, rig: import('../xr/rig.js').XRRig,
   *   settings?: import('../core/settings.js').Settings}} opts settings default to audio.settings
   */
  constructor({ audio, rig, settings = null }) {
    this.audio = audio;
    this.rig = rig;
    this.settings = settings || (audio && audio.settings) || null;
    this.loadout = null;
    this._offs = [];
    this._swing = [{ armed: true, cool: 0 }, { armed: true, cool: 0 }];
    this._chain = -1;
    this._chainCount = 0;
    this._lastCombo = 0;
    /** true while the lesson's ghost plays: heard, not felt. */
    this.mute = false;
    /** Demo play: note / bead entities whose sound is scheduled ahead (set with setAutoplay before bind). */
    this.autoplay = false;
    this._pending = [];
    /** @type {HitTuning|null} the song's key and the chime tuning (setAnalysis) */
    this.tuning = null;
    /** Called with the combo at each milestone (main.js pulses the world). */
    this.onMilestone = null;
    this._o = { gain: 1, pan: 0, rate: 1, delay: 0 };   // reused sfx options: no allocation per hit
  }

  /** Demo-bot play: hit / bead sounds are scheduled ahead so that they are heard exactly on note.t. */
  setAutoplay(on) { this.autoplay = !!on; this._pending.length = 0; }

  /** The analysis of the song about to be played (null: none): estimates its key for the tuned hit layer. */
  setAnalysis(analysis) {
    try { this.tuning = analysis ? new HitTuning(analysis) : null; } catch { this.tuning = null; }
  }

  _setting(key, dflt) {
    const s = this.settings;
    if (!s) return dflt;
    const v = s.get(key);
    return v === undefined ? dflt : v;
  }

  /** Delay for a hit sound (see the header). */
  hitDelay(timingError) {
    const lead = this.rig.displayLead || 0;
    const early = timingError < 0 ? -timingError : 0;
    return clamp(early + lead - this.audio.soundDelay, 0, MAX_SOUND_DELAY);
  }

  _sfx(name, gain, pan, rate, delay) {
    const o = this._o;
    o.gain = gain; o.pan = pan; o.rate = rate; o.delay = delay;
    this.audio.sfx(name, o);
  }

  /** Every sound layer of a note hit at strength s (0..1), heard after `delay`. */
  _hitSound(e, perfect, s, pan, delay) {
    const kind = e.kind;
    const name = (perfect ? PERFECT_SOUND : HIT_SOUND)[kind] || 'slash';
    this._sfx(name, hitGain(s), pan, 0.94 + Math.random() * 0.14, delay);
    const sg = sparkGain(s);
    if (sg > 0) this._sfx('spark', sg, pan, 0.95 + Math.random() * 0.1, delay);
    const tg = thumpGain(kind, s);
    if (tg > 0) this._sfx('thump', tg, pan * 0.5, 1, delay);
    const tu = this.tuning;
    if (tu && tu.confident && this._setting('tunedHits', true)) {
      const rate = tu.rateAt(e.t);
      if (rate > 0) this._sfx('chime', chimeGain(s), pan, rate, delay);
    }
  }

  /** Demo play, once per frame (dt = this frame's interval): schedule the sounds of the notes and beads due soon. */
  schedule(dt = 0) {
    const P = this._pending;
    if (!this.autoplay || !P.length || !this.audio.playing) return;
    const a = this.audio;
    const ahead = a.soundDelay + PRESCHEDULE_MARGIN + 1.5 * Math.min(0.5, Math.max(this.rig.frameInterval || 0, dt || 0));
    const heard = a.songTime;
    for (let i = P.length - 1; i >= 0; i--) {
      const e = P[i];
      if (e.state !== 'active') { P.splice(i, 1); continue; }
      if (heard < e.t - ahead) continue;
      P.splice(i, 1);
      e._sfxAt = a.delayFor(e.t);
      const delay = Math.max(0, e._sfxAt);
      if (e.type === 'bead') {
        if (e.chain === this._chain) this._chainCount++; else { this._chain = e.chain; this._chainCount = 0; }
        this._sfx('bead', 0.7, clamp(e._hx / (e._shot ? 3 : 1.4), -1, 1), 1 + Math.min(this._chainCount, 12) * 0.022, delay);
      } else {
        const pan = clamp(e._hx / (e.kind === 'shot' ? 3 : 1.4), -1, 1);
        if (e.kind === 'shot') this._sfx('shot_fire', 0.7, e.hand === 0 ? -0.35 : 0.35, 0.96 + Math.random() * 0.08, delay);
        this._hitSound(e, true, 0.9, pan, delay);   // the bot hits cleanly
      }
      e._sfxPre = true;
    }
  }

  setLoadout(loadout) { this.loadout = loadout; }

  _pulse(hand, intensity, ms) {
    if (this.mute) return;
    const hands = this.rig.hands;
    if (hands[hand]) hands[hand].pulse(intensity, ms);
    // a two-handed weapon is felt in both hands
    if (this.loadout && WEAPONS[weaponForHand(this.loadout, hand)].twoHanded && hands[1 - hand]) hands[1 - hand].pulse(intensity * 0.6, ms);
  }

  _milestone(combo) {
    let rate = 1;
    const tu = this.tuning;
    if (tu && tu.confident && this._setting('tunedHits', true)) {
      let d = (((tu.key.tonic - MILESTONE_MIDI) % 12) + 12) % 12;   // root on the key's tonic, within ±6 semitones
      if (d > 6) d -= 12;
      rate = Math.pow(2, d / 12);
    }
    this._sfx('milestone', 0.75, 0, rate, this.hitDelay(0));
    if (this.onMilestone) this.onMilestone(combo);
  }

  /** Subscribe to a session. */
  bind(session) {
    this.unbind();
    const a = this.audio;
    const pan = (p, wide) => clamp(p.x / (wide ? 3 : 1.4), -1, 1);
    this._lastCombo = 0;
    this._pending.length = 0;
    this._offs = [
      session.on('spawn', (e) => { if (this.autoplay && (e.type === 'note' || e.type === 'bead')) this._pending.push(e); }),
      session.on('hit', (h) => {
        const kind = h.entity.kind;
        const perfect = h.judgement === 'perfect';
        const s = hitStrength(kind, h.quality, h.power);
        if (!h.entity._sfxPre) this._hitSound(h.entity, perfect, s, pan(h.point, kind === 'shot'), this.hitDelay(h.timingError));
        hitPulse(kind, s, perfect, _pulse);
        this._pulse(h.hand, _pulse[0], _pulse[1]);
      }),
      session.on('bad', (b) => {
        this._sfx(b.reason === 'mine' ? 'mine' : 'bad', 1, pan(b.point, false), 1, 0);
        this._pulse(b.hand, 1, b.reason === 'mine' ? 160 : 90);
      }),
      session.on('miss', (m) => {
        this._sfx('miss', 0.55, clamp(m.entity.pos.x / 1.4, -1, 1), 1, 0);
        if (a.muffle && this._setting('missMuffle', true)) a.muffle();
      }),
      session.on('collect', (c) => {
        if (c.entity._sfxPre) { this._pulse(c.hand, 0.3, 14); return; }
        if (c.entity.chain === this._chain) this._chainCount++; else { this._chain = c.entity.chain; this._chainCount = 0; }
        this._sfx('bead', 0.7, pan(c.point, c.entity.kind === 'shot'), 1 + Math.min(this._chainCount, 12) * 0.022, this.hitDelay(0));
        this._pulse(c.hand, 0.3, 14);
      }),
      session.on('shot', (s) => {
        if (s.entity && s.entity._sfxPre) { this._pulse(s.hand, 0.55, 28); return; }
        this._sfx('shot_fire', s.entity ? 0.7 : 0.9, s.hand === 0 ? -0.35 : 0.35, 0.96 + Math.random() * 0.08, 0);
        this._pulse(s.hand, 0.55, 28);
      }),
      session.on('wall', (w) => {
        if (!w.inside) return;
        this._sfx('wall', 1, 0, 1, 0);
        if (this.rig.hands[0]) this.rig.hands[0].pulse(0.9, 140);
        if (this.rig.hands[1]) this.rig.hands[1].pulse(0.9, 140);
      }),
      session.on('multiplier', (m) => { if (m.up) this._sfx('combo_up', 0.8, 0, 1, 0); }),
      session.on('combo', (c) => {
        if (c.broke && this._lastCombo >= 10) this._sfx('combo_break', 0.8, 0, 1, 0);
        else if (!c.broke && c.combo > this._lastCombo && isMilestone(c.combo)) this._milestone(c.combo);
        this._lastCombo = c.combo;
      }),
    ];
  }

  unbind() {
    for (const off of this._offs) off();
    this._offs = [];
    this._pending.length = 0;
  }

  /** Whoosh when a blade, a hammer or a fist is swung fast (also in the lobby). */
  update(dt, kinematics) {
    if (!this.loadout) return;
    for (let i = 0; i < 2; i++) {
      const w = kinematics.hands[i];
      const s = this._swing[i];
      s.cool -= dt;
      if (!w || !w.active) { s.armed = true; continue; }
      const limit = SWING_SPEED[kindForHand(this.loadout, i)];
      if (!limit) continue;
      if (w.speed < limit * 0.55) s.armed = true;
      else if (s.armed && s.cool <= 0 && w.speed > limit) {
        s.armed = false;
        s.cool = 0.16;
        const over = clamp((w.speed - limit) / 10, 0, 1);
        this._sfx('swing', 0.22 + 0.4 * over, i === 0 ? -0.3 : 0.3, 0.9 + 0.45 * over, 0);
      }
    }
  }
}
