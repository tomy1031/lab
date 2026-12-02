// js/game/feedback.js — answers what happens in a run with sound and vibration (the picture is the views' job).
import { kindForHand, WEAPONS, weaponForHand } from '../core/weapons.js';

const HIT_SOUND = { slash: 'slash', smash: 'smash', punch: 'punch', guard: 'guard', shot: 'shot_hit' };
const PERFECT_SOUND = { slash: 'slash_perfect', smash: 'smash_perfect', punch: 'punch_perfect', guard: 'guard_perfect', shot: 'shot_perfect' };
/** [intensity, milliseconds] of the controller pulse for a good hit of each kind. */
const HIT_PULSE = { slash: [0.75, 30], smash: [1.0, 70], punch: [0.95, 45], guard: [0.85, 50], shot: [0.4, 20] };
/** Speed (m/s) at which a moving weapon starts to whoosh, by kind (kinds not listed are silent). */
const SWING_SPEED = { slash: 6.5, smash: 5.0, punch: 3.2 };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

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
    this._offs = [
      session.on('hit', (h) => {
        const kind = h.entity.kind;
        const perfect = h.judgement === 'perfect';
        const name = (perfect ? PERFECT_SOUND : HIT_SOUND)[kind] || 'slash';
        const power = clamp(h.quality, 0, 1);
        a.sfx(name, { pan: pan(h.point, kind === 'shot'), rate: 0.94 + Math.random() * 0.14, gain: 0.75 + 0.25 * power });
        const [i, ms] = HIT_PULSE[kind] || HIT_PULSE.slash;
        this._pulse(h.hand, i * (perfect ? 1 : 0.8), ms);
      }),
      session.on('bad', (b) => {
        a.sfx(b.reason === 'mine' ? 'mine' : 'bad', { pan: pan(b.point, false) });
        this._pulse(b.hand, 1, b.reason === 'mine' ? 160 : 90);
      }),
      session.on('miss', (m) => { a.sfx('miss', { gain: 0.55, pan: clamp(m.entity.pos.x / 1.4, -1, 1) }); }),
      session.on('collect', (c) => {
        if (c.entity.chain === this._chain) this._chainCount++; else { this._chain = c.entity.chain; this._chainCount = 0; }
        a.sfx('bead', { pan: pan(c.point, c.entity.kind === 'shot'), rate: 1 + Math.min(this._chainCount, 12) * 0.022, gain: 0.7 });
        this._pulse(c.hand, 0.3, 14);
      }),
      session.on('shot', (s) => {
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
