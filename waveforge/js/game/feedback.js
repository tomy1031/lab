// js/game/feedback.js — answers what happens in a run with sound and vibration (the picture is the views' job).
//
// Timing of the hit sounds. The session runs on DISPLAY time (song time heard now + rig.displayLead): a hit judged in
// this frame happens, for the player, when the frame is seen, `lead` s from now. A sound started now is heard
// `audio.soundDelay` (= output latency + calibration offset) from now. So a hit's sound is delayed by
//   delay = clamp(max(0, −timingError) + lead − soundDelay, 0, MAX_SOUND_DELAY)
// — an early hit is heard ON the note's beat as far as possible, a late one at once (haptics are always at once).
// Demo-bot play (the hit time is known in advance): every note / bead sound is scheduled ahead on the audio clock
// (audio.delayFor(note.t)) a little before it is due, so it is heard exactly at note.t; the on-hit sound is then
// skipped for that entity.
import { kindForHand, WEAPONS, weaponForHand } from '../core/weapons.js';

const HIT_SOUND = { slash: 'slash', smash: 'smash', punch: 'punch', guard: 'guard', shot: 'shot_hit' };
const PERFECT_SOUND = { slash: 'slash_perfect', smash: 'smash_perfect', punch: 'punch_perfect', guard: 'guard_perfect', shot: 'shot_perfect' };
/** [intensity, milliseconds] of the controller pulse for a good hit of each kind. */
const HIT_PULSE = { slash: [0.75, 30], smash: [1.0, 70], punch: [0.95, 45], guard: [0.85, 50], shot: [0.4, 20] };
/** Speed (m/s) at which a moving weapon starts to whoosh, by kind (kinds not listed are silent). */
const SWING_SPEED = { slash: 6.5, smash: 5.0, punch: 3.2 };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** An early hit's sound is held back at most this long (s). */
export const MAX_SOUND_DELAY = 0.12;
/** Demo play: a sound is scheduled when the heard song time passes t − soundDelay − PRESCHEDULE_MARGIN − 1.5 frames. */
export const PRESCHEDULE_MARGIN = 0.03;

export class Feedback {
  /** @param {{audio: import('../audio/engine.js').AudioEngine, rig: import('../xr/rig.js').XRRig}} opts */
  constructor({ audio, rig }) {
    this.audio = audio;
    this.rig = rig;
    this.loadout = null;
    this._offs = [];
    this._swing = [{ armed: true, cool: 0 }, { armed: true, cool: 0 }];
    this._chain = -1;
    this._chainCount = 0;
    this._lastCombo = 0;
    /** Demo play: note / bead entities whose sound is scheduled ahead (set with setAutoplay before bind). */
    this.autoplay = false;
    this._pending = [];
  }

  /** Demo-bot play: hit / bead sounds are scheduled ahead so that they are heard exactly on note.t. */
  setAutoplay(on) { this.autoplay = !!on; this._pending.length = 0; }

  /** Delay for a hit sound (see the header). */
  hitDelay(timingError) {
    const lead = this.rig.displayLead || 0;
    const early = timingError < 0 ? -timingError : 0;
    return clamp(early + lead - this.audio.soundDelay, 0, MAX_SOUND_DELAY);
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
        a.sfx('bead', { pan: clamp(e._hx / (e._shot ? 3 : 1.4), -1, 1), rate: 1 + Math.min(this._chainCount, 12) * 0.022, gain: 0.7, delay });
      } else {
        if (e.kind === 'shot') a.sfx('shot_fire', { pan: e.hand === 0 ? -0.35 : 0.35, rate: 0.96 + Math.random() * 0.08, gain: 0.7, delay });
        a.sfx(PERFECT_SOUND[e.kind] || 'slash_perfect', { pan: clamp(e._hx / (e.kind === 'shot' ? 3 : 1.4), -1, 1), rate: 0.94 + Math.random() * 0.14, gain: 1, delay });
      }
      e._sfxPre = true;
    }
  }

  setLoadout(loadout) { this.loadout = loadout; }

  _pulse(hand, intensity, ms) {
    const hands = this.rig.hands;
    if (hands[hand]) hands[hand].pulse(intensity, ms);
    // a two-handed weapon is felt in both hands
    if (this.loadout && WEAPONS[weaponForHand(this.loadout, hand)].twoHanded && hands[1 - hand]) hands[1 - hand].pulse(intensity * 0.6, ms);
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
        const name = (perfect ? PERFECT_SOUND : HIT_SOUND)[kind] || 'slash';
        const power = clamp(h.quality, 0, 1);
        if (!h.entity._sfxPre) a.sfx(name, { pan: pan(h.point, kind === 'shot'), rate: 0.94 + Math.random() * 0.14, gain: 0.75 + 0.25 * power, delay: this.hitDelay(h.timingError) });
        const [i, ms] = HIT_PULSE[kind] || HIT_PULSE.slash;
        this._pulse(h.hand, i * (perfect ? 1 : 0.8), ms);
      }),
      session.on('bad', (b) => {
        a.sfx(b.reason === 'mine' ? 'mine' : 'bad', { pan: pan(b.point, false) });
        this._pulse(b.hand, 1, b.reason === 'mine' ? 160 : 90);
      }),
      session.on('miss', (m) => { a.sfx('miss', { gain: 0.55, pan: clamp(m.entity.pos.x / 1.4, -1, 1) }); }),
      session.on('collect', (c) => {
        if (c.entity._sfxPre) { this._pulse(c.hand, 0.3, 14); return; }
        if (c.entity.chain === this._chain) this._chainCount++; else { this._chain = c.entity.chain; this._chainCount = 0; }
        a.sfx('bead', { pan: pan(c.point, c.entity.kind === 'shot'), rate: 1 + Math.min(this._chainCount, 12) * 0.022, gain: 0.7, delay: this.hitDelay(0) });
        this._pulse(c.hand, 0.3, 14);
      }),
      session.on('shot', (s) => {
        if (s.entity && s.entity._sfxPre) { this._pulse(s.hand, 0.55, 28); return; }
        a.sfx('shot_fire', { pan: s.hand === 0 ? -0.35 : 0.35, rate: 0.96 + Math.random() * 0.08, gain: s.entity ? 0.7 : 0.9 });
        this._pulse(s.hand, 0.55, 28);
      }),
      session.on('wall', (w) => {
        if (!w.inside) return;
        a.sfx('wall');
        if (this.rig.hands[0]) this.rig.hands[0].pulse(0.9, 140);
        if (this.rig.hands[1]) this.rig.hands[1].pulse(0.9, 140);
      }),
      session.on('multiplier', (m) => { if (m.up) a.sfx('combo_up', { gain: 0.8 }); }),
      session.on('combo', (c) => {
        if (c.broke && this._lastCombo >= 10) a.sfx('combo_break', { gain: 0.8 });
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
        this.audio.sfx('swing', { gain: 0.22 + 0.4 * over, rate: 0.9 + 0.45 * over, pan: i === 0 ? -0.3 : 0.3 });
      }
    }
  }
}
