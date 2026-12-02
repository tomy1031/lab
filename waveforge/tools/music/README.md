# tools/music — the WAVEFORGE song synth

Original songs composed in code. A pure-JS offline synth / sequencer (Node 22, no dependencies; ffmpeg only encodes)
renders a mastered 48 kHz stereo track **and its ground-truth `Analysis`** (`js/core/types.js`): exact beats, every drum
hit, the lead line, sections, energy. The game plays the Ogg and builds its charts from that JSON.

```
node tools/music/render.mjs wf-ignition      # → songs/wf-ignition.ogg + .analysis.json, updates songs/index.json
node tools/music/render.mjs all              # every tools/music/songs/<id>.mjs whose name does not start with "_"
node tools/music/render.mjs my-song --out /tmp/x --spec   # experiment: nothing written to songs/, plus a spectrogram
node tools/music/render.mjs my-song --solo kick,bass --wav   # only these tracks, stop after the WAV  (--mute a,b too)
node tools/music/inspect.mjs wf-ignition     # "listen with numbers": loudness, bands, stereo, per section
node tests/music.mjs                         # every shipped song + the engine, < 30 s
```
A 2:26 song with 25 tracks renders in about 25 s (20 s of synthesis). Intermediate files go to `$WF_MUSIC_TMP`, else the shared scratchpad
of DESIGN §1, else the OS temp folder.

| file | what |
|---|---|
| `dsp.mjs` | filters (RBJ biquad, ZDF state-variable), saturation, chorus, ping-pong delay, FDN reverb, compressor, soft clip, look-ahead limiter, BS.1770 loudness meter, true-peak meter, WAV writer |
| `voices.mjs` | the instruments |
| `theory.mjs` | note names, scales, chords, progressions, the note mini-notation |
| `engine.mjs` | `Song` / sections / patterns / automation, mixer, buses, mastering, ground truth |
| `render.mjs` | CLI: render → WAV → Ogg q5 → measure → (re-master if needed) → JSON + index |
| `inspect.mjs` | mix report of a file |
| `songs/<id>.mjs` | one module per song; `_demo.mjs` auditions every instrument and is the template to copy |

## A song

A song module default-exports a function that returns a `Song`. Everything is in beats; sections follow each other.

```js
import { Song, inst } from '../engine.mjs';
export default function build() {
  const s = new Song({ id: 'wf-example', title: 'Example', genre: 'ハウス', bpm: 124, key: 'a', scale: 'minor',
    seed: 3, env: 'forge', hue: 30 });        // meter 4, swing 0, t0 0.1 s before bar 1, tail 3 s of ring-out
  s.setFx({ reverb: { time: 2.6 }, delay: { beats: 0.75, feedback: 0.4 } });

  // track(name, instrument, mix) — `gt` makes its hits ground-truth onsets; the kick drives the sidechain
  s.track('kick', inst.kick(), { gain: -6, gt: 'kick', sidechain: true });
  s.track('clap', inst.clap(), { gain: -8.5, gt: 'snare', rev: 0.2 });
  s.track('chh', inst.hat(), { gain: -16, gt: 'hat', pan: 0.2, choke: 'hh' });
  s.track('ohh', inst.hat({ decay: 0.15, len: 0.45 }), { gain: -16.5, gt: 'hat', pan: 0.25, choke: 'hh' });
  s.track('sub', inst.synth({ mono: true, wave: 'sine', keytrack: 0 }), { gain: -6.5, duck: 0.95 });
  s.track('pad', inst.synth({ unison: 5, detune: 22, cutoff: 1100, amp: [0.3, 0.6, 0.85, 0.9] }), { gain: -17, duck: 0.55, hp: 200, rev: 0.45, chorus: true });
  s.track('lead', inst.synth({ mono: true, unison: 3, glide: 0.03, cutoff: 3800, envAmt: 1.5 }), { gain: -8, dly: 0.26, rev: 0.2, hp: 200 });
  s.track('riser', inst.riser(), { gain: -13 });

  s.section('intro', { bars: 4, label: 'intro', energy: 0.3 }, (b) => {
    b.chords('pad', 'Am F C G');                               // one chord per bar, voice-led
    b.auto('pad', 'cut', [[0, -2.5], [16, 0]]);                // the pad's filter opens over the four bars
    b.hits('chh', 'x...x...x...x...', { bars: [1, 4] });       // first drum hit in bar 2 (≥ 1.5 s into the file)
    b.hit('riser', 8, { dur: 8 });
  });
  s.section('drop', { bars: 8, label: 'drop', energy: 1 }, (b) => {
    b.hits('kick', 'X...X...X...X...').hits('clap', '....X.......X...');
    b.hits('chh', 'x..xx..xx..xx..x').hits('ohh', '..X...X...X...X.');
    b.notes('sub', 'R:4 |', { rep: 8, prog: 'Am F C G', fold: 28 });          // chord roots, folded into E1…D#2
    b.chords('pad', 'Am F C G');
    b.notes('lead', 'e5:.75 e5:.75~ d5:.5~ c5:1~ a4:1 | c5:2 _:2 |', { rep: 4, lead: true });   // the ground-truth melody
  });
  return s;
}
```

### `new Song(meta)`
`id, title, genre, bpm` (constant tempo), `meter` 4, `swing` 0 (0…0.5: the off 16ths are delayed by that fraction of a
16th), `key` `'a'` + `scale` `'minor'` (for scale-degree notes; scales: major minor dorian phrygian lydian mixolydian
harmonic pentMinor pentMajor hirajoshi insen yo), `seed` (all noise and humanising: same seed → same samples), `t0` 0.1 (s
of silence before bar 1), `tail` 3 (s after the last bar for the ring-out), `env`, `hue`, `artist` `'WAVEFORGE'`.

### `song.track(name, instrument, mix)`
`gain` dB · `pan` −1…1 · `rev` / `dly` send levels 0…1 · `duck` 0…1 sidechain depth · `sidechain: true` (its hits trigger the
ducking) · `gt: 'kick'|'snare'|'hat'|'perc'` (its hits become onsets) · `choke: 'name'` (a hit cuts the ringing hit of the
same group before it: open / closed hats) · `eq: [[type, Hz, q, dB], …]` (lp hp bp notch peak ls hs) · `hp` / `lp` Hz ·
`drive` (tanh saturation) · `chorus: true | { rate, depth, base, mix }` · `width` (0 mono, 1 as is, > 1 wider) · `mute`.
Insert order: eq → hp/lp → drive → chorus → automated lp/hp → width → duck → gain → sends (post-fader).

### `song.section(name, { bars, label, energy }, (b) => { … })`
`label` is an `AnalysisSection` label (intro verse chorus bridge break drop build outro), `energy` 0…1 as intended.
Inside, positions are beats from the section start:

| call | what |
|---|---|
| `b.hits(track, 'X..x..o.g…', o)` | step pattern: `X` accent (1.0) `x` (0.8) `o` soft (0.6) `g` ghost (0.35) `.`/`-` rest; spaces and `\|` ignored; repeats over the range. `o`: `bars: [from, to)`, `step` 0.25 beats per character, `vel` scale, `pitch` (note or array cycled per hit — toms), `pan` (number or array), `dur` beats, `human` 0.06 (velocity ±) |
| `b.hit(track, beat, { dur, vel, pitch, pan })` | one event: crash, impact, riser (`dur` = its length in beats) |
| `b.notes(track, seq, o)` | notes in the mini-notation below, or `[[beat, beats, pitch, vel?], …]`. `o`: `at` beat offset, `rep`, `len` (beats per repeat; default: the sequence rounded up to bars), `oct` 4, `prog` (progression for chord-tone tokens), `fold` (MIDI: chord roots folded into [fold, fold+12)), `transpose`, `vel`, `gate` 0.92, `human` 0.05, `pan`, **`lead: true`** (these notes are the ground-truth melody), `vocal` (override 0/1) |
| `b.chords(track, prog, o)` | chords of a progression, repeated to the section end. `o`: `at`, `rep`, `oct` 4, `voicing` (`'lead'`: notes folded into one octave around `center` — smooth voice leading; `'root'`), `rhythm` (step pattern → stabs, else sustained), `step`, `dur`, `gate`, `vel`, `strum` |
| `b.arp(track, prog, o)` | arpeggio: `rate` 0.25, `pattern` `'up'\|'down'\|'updown'` or indices `[0,2,1,2,…]`, `octaves`, `oct`, `gate` 0.6, `accent` (step pattern of velocities, rests skipped), `bars`, `pan` (array = ping-pong), `lead` |
| `b.auto(track, param, [[beat, value], …])` | automation: `'cut'` (octaves added to the synth voice's filter), `'gain'` (dB), `'lp'` / `'hp'` (Hz, a filter over the whole track). Linear between the points of one call, held between calls |

Progressions: `'Am F C G'` (one bar each) or `'F G E:8'` (beats). Chord qualities: major `m 5 7 maj7 m7 sus2 sus4 dim aug
add9 madd9 9 m9 maj9 6 m6 7sus4`, slash bass `C/E`. A progression shorter than the section repeats — pass `rep: 1` if it
must not.

### Note mini-notation (`theory.mjs → parseSeq`)
Tokens separated by spaces: `pitch[:beats][flags]`.
- pitch: note name in lower case `a4 f#3 bb2` · scale degree of the song key `1…9`, accidental after the digit, `'` / `,`
  for an octave up / down: `5 3b 1' 7,` · chord tone of the current chord (needs `prog`): `R` root `T` third `F` fifth `S`
  seventh (or octave), with octave marks · `_` rest · `a3+c4+e4` chord
- `:beats` duration (`:.75`, `:1/3`), kept for the following tokens
- flags: `!` accent · `?` soft · `~` slur into the next note (overlap → legato / glide on mono instruments)
- `|` bar line: ignored, but **warns when it is not on a bar boundary** — write them, they catch wrong durations

Mono instruments (`synth({ mono: true })`, `vox`, `flute`) render notes that touch or overlap as one phrase: pitch
glides, and `vox` / legato synths do not re-attack. A note without `~` ends at 92 % of its length (`gate`), so the next one
starts a new phrase (new attack, new scoop). Repeated pitches need that gap to be heard as two notes.

## Instruments (`inst.*`, defaults in brackets)
Raw level: about −3 dBFS peak at velocity 1 (pad chords sum higher), so a track's `gain` is roughly its peak level.
Velocity → amplitude is `v^1.5`. Every voice starts exactly on its sample and fades out by itself.

**Drums** (hits)
- `kick({ f 55, sweep 170, sweepT 0.035, punch 600, punchT 0.005, hold 0.04, decay 0.16, len 0.45, click 0.35, drive 1.5 })`
  — sine at `f` Hz with two exponential pitch sweeps (body, punch), a 5 ms noise click, tanh. Tune `f` to the key.
- `snare({ f 195, tone 0.6, toneDecay 0.055, noise 0.8, decay 0.11, hp 1500, lp 9500, snap 0.6, len 0.34 })` — two swept sines + band-limited noise.
- `clap({ f 1250, q 1.3, decay 0.1, spread 0.0105, len 0.36 })` — three noise bursts, then a tail. Layer it on the snare: hits of the same type within 12 ms are one onset.
- `hat({ f 320, decay 0.028, len 0.11, bp 9500, hp 7000, tone 0.8, noise 0.5, attack 0, bell 0 })` — six inharmonic squares + noise.
  Closed: defaults. Open: `{ decay: 0.15, len: 0.45 }` in the same `choke` group. Ride: `{ bp: 6500, hp: 4200, decay: 0.35, len: 0.9, bell: 0.3 }`.
- `crash({ decay 0.75, len 2.4, hp 3200, f 410 })` (stereo) · `shaker({ f 7200, q 1.1, attack 0.008, decay 0.035, len 0.14 })`
- `tom({ f 110, sweep 0.9, sweepT 0.035, decay 0.17, len 0.5, noise 0.18 })` — the event's `pitch` overrides `f` · `rim({ f1 1720, f2 470, decay 0.011, len 0.08, click 0.6 })`

**Synths** (notes)
- `synth({...})` — the workhorse: bass, supersaw pad, pluck, lead. `wave` saw|square|tri|sine, `pw`, `unison` [1], `detune` cents [14],
  `spread` [0.7] (0 = mono-safe), `sub` (sine one octave down), `noise`, `oct`; filter `cutoff` [2400], `res` 0…1, `poles` 2|4, `ftype` lp|bp|hp,
  `envAmt` octaves, `keytrack` [0.3], `velCut` [0.5], `filt` [a,d,s,r]; `amp` [a,d,s,r] [0.004, 0.1, 0.8, 0.12]; `drive`;
  `mono` + `glide` s, `legato`, `scoop` [semitones, s], `vib` [semitones, Hz, delay s]; `lfo { amt (octaves), rate (cycles per beat),
  shape sin|saw|sq|tri, phase }` — a filter LFO locked to the song position (wobbles, rhythmic gates); `gain`.
- `fm({ ratio 2, index 2.5, indexDecay 0.18, indexSus 0.15, amp [0.002, 0.5, 0, 0.2], detune 5, oct, gain })` — two-operator FM: electric piano, bells, glassy arps (`ratio: 3, index: 1.5, indexDecay: 0.07`).
- `pluck({ decay 1.6, bright 0.65, damp 0.5, pick 0.2, buzz 0, rel 0, body 4, oct, gain })` — Karplus-Strong string: koto (`bright: 0.85, damp: 0.35`), shamisen (`buzz: 0.3, decay: 0.7`), harp. Rings out unless `rel` > 0.
- `vox({ vowels 'aoae', glide 0.07, scoop [1.6, 0.06], vib [0.38, 5.6, 0.22], breath 0.05, amp [0.03, 0.15, 0.9, 0.18], tilt 4200, bright 1, double 0.3, shift 1, body 0.2, level 0.42, oct, gain })`
  — the vocal-like lead (`vocal = 1` in the ground truth): glottal saw → four morphing formant band-passes (the vowel changes per note, the first formant follows high notes), breath, delayed vibrato, portamento, a scoop into each phrase; levelled internally so every vowel and pitch is equally loud. Best between A3 and B5.
- `flute({ breath 0.22, chiff 0.6, h2 0.32, h3 0.1, vib [0.22, 5.1, 0.25], glide 0.05, scoop [0.8, 0.05], amp [0.045, 0.12, 0.85, 0.14], oct, gain })` — breathy flute / shakuhachi (more `breath` and `chiff`, `scoop: [1.5, 0.08]`).

**Effects voices** (one `b.hit` each)
- `riser({ from 350, to 11000, q 2.2, curve 2, down false, tone 0.2, toneUp 24, gain })` — noise sweep + rising tone over the event's `dur`. Downlifter: `{ from: 9000, to: 250, down: true, tone: 0 }`.
- `impact({ f 42, decay 0.55, noise 0.7, len 2.6, gain })` — sub boom + closing noise.
- `reverse(instrument)` — any voice backwards, growing for `dur` and cut there: `reverse(crash())` is the reverse-cymbal swell. Place the event `dur` beats *before* the beat it leads into.

## Buses and master (`song.setFx`)
- `reverb { time 2.2 (RT60 s), damp 0.45, size 1, predelay 0.02, gain 1, hp 250, lp 9000, duck 0.3 }` — send reverb: 4 all-passes per side into an 8-line FDN.
- `delay { beats 0.75, feedback 0.4, lp 4500, hp 350, gain 1, toReverb 0.2, duck 0.3 }` — tempo-synced ping-pong.
- `duck { attack 0.004, hold 0.05, release 0.2, curve 2 }` — the sidechain is a drawn envelope per kick hit, not a detector: exact and click-free.
- `master { lufs −14, ceiling −2 (dBFS), glue { threshold −10, ratio 2, knee 6, attack 0.03, release 0.25 }, clipKnee 0.75, clipMax 1.2, monoBelow 130 }`
  — 24 Hz high-pass → side channel high-passed at 130 Hz (mono lows) → glue compressor at a normalised level → gain → soft clip
  → look-ahead limiter; the gain is iterated until the BS.1770 loudness is on target. `render.mjs` then measures the *decoded Ogg*
  with ffmpeg `ebur128` and re-masters with a lower ceiling / corrected target if the true peak is above −1.15 dBTP or the loudness is off by more than 0.25 LU (Vorbis adds 0.2–0.3 dB of peak).

## Ground truth
Recorded while sequencing, never detected: what you write is what the game gets.
- `beats`: `t0 + i · 60 / bpm` over the whole file; `downbeats`: every `meter`-th index; `bpmConfidence` 1.
- `onsets`: every hit of a track with `gt` → `{ t, type, strength, pan }`. `strength` is the velocity as it sounds (pattern letter ×
  `vel` × humanising × the track's gain automation — a roll's crescendo counts), divided by the strongest hit of that type.
- `melody`: every note of a call with `lead: true` → `{ t, dur, pitch, strength, vocal }`; `pitch` is the sounding MIDI note,
  `vocal` 1 for `vox`. **Mark one part at a time**: `tests/music.mjs` fails on overlapping lead notes.
- `sections`: contiguous, 0 … duration, with your `label` and intended `energy`; `energy`: RMS of the master per 0.25 s, 0…1.
- Times are exact: voices start on their sample, and the limiter looks ahead without delaying (the test finds the kicks
  of the encoded Ogg at the listed times with a median error of 0.4 ms).

## Check without ears
- `render.mjs` prints, per track, events / peak / RMS after the fader, and per section the loudness after the master.
- `inspect.mjs <id>`: per section loudness, crest, seven band levels (dB of the total), stereo correlation of the lows.
  A dense electro section of Ignition reads `sub −6 · bass −5 · lowmid −9 · mud −11 · mid −7 · pres −15 · air −17`; "mud" (250–500 Hz)
  must stay below "lowmid", and `corr<120` must be ≈ 1.
- `--spec` (render) or `inspect.mjs <id> --spec out.png` (log frequency): look for the kick sweeps, the sidechain gaps in the bass, an empty gap before a drop, a tail that dies.
- `tests/music.mjs`: decode, duration, true peak, loudness, DC, silent edges, well-formed truth, and the onset check
  (energy must rise ≥ 3 dB within ±5 ms of ≥ 95 % of the sampled kicks / snares, in the band of that drum). It caught real
  mix faults here — a snare roll buried under the riser and the vocal.

## Mixing advice learnt the hard way
1. The master only normalises: balance is yours. Start from Ignition's gains — kick −6, snare −8, clap −8.5, hats −16, ride −20, shaker −19,
   toms −8.5, crash −12, sub −6.5, mid bass −8, supersaw stabs −12, sustained saws −15, pad −17, arp −14, lead −8, vox −12.5,
   koto −10, flute −10, riser −13, impact −8.
2. The first mix was 10 dB too kick-heavy and dull (`pres −20`). Bring the music *up* to the kick; open supersaw cutoffs (4.5–6 kHz) before reaching for EQ.
3. Bass = a mono sine sub (`duck: 0.95`, roots folded to E1…D#2 with `fold: 28`) + a mid bass an octave up with `hp: 70`. The kick's
   55 Hz stays clear because the sub is gone while it sounds. Never chorus or spread anything below 150 Hz.
4. `hp: 200` on every pad, lead and vocal; cut 300–350 Hz on dense saws (`eq: [['peak', 350, 1, -3]]`).
5. Section contrast is arranged, not mastered: aim for ≥ 5 dB between drop and break in the report (Ignition: −12.5 vs −17.8 LUFS).
6. Drums must win their moment: keep risers ≤ −13 dB, sing softer in builds (`vel: 0.85`), automate the roll up (`'gain'` −6 → +3 dB),
   write fills with `X`. Give the kick `click: 0.6` in dense songs — the sidechain removes the mids exactly when it hits.
7. The vocal lead is loud for its peak level (it is sustained): −12 dB is plenty. Detach repeated notes, slur moving ones.
8. Plucks have spiky attacks (peak ≫ RMS): judge them by the section loudness, not by their peak.
9. Automation jumps at the start of each `b.auto` call — reset `'cut'` at the top of a drop (`[[0, 0]]`), or the build's value stays.
10. Reverb on drums ≤ 0.25; the reverb and delay returns are ducked by the kick (0.3) so the drop stays dry and punchy.

## Checklist for a new song
1. Copy `songs/_demo.mjs` to `songs/wf-<name>.mjs`; set id, title, genre (Japanese label), bpm (90–175), key, env, hue, seed.
2. Plan 1:45–2:45: intro → verse → build → drop / chorus → break → final chorus → outro, with section energies.
   Bars × meter × 60 / bpm + t0 + tail = the length.
3. **No drum hit and no lead note before 1.5 s**: start them in bar 2 (bar 3 above 160 BPM); fill bar 1 with a pad, a swell.
4. Tune the kick (`f`) and the sub to the key; write a progression with a dominant somewhere; make the bass move.
5. Write the hook as notation with bar lines; sing it. One `lead: true` part at a time; long notes for the break (bead chains).
6. Leave a gap before each drop (riser stops, reverse crash, no kick), mark the downbeat with crash + impact.
7. End on a chord that rings: last notes, then `tail` ≥ 3 s. The engine fades the last 0.4 s.
8. `render.mjs <id> --out <tmp>`: read the track and section report; `inspect.mjs`; fix the balance; look at one spectrogram.
9. `render.mjs <id>` (writes `songs/`), then `node tests/music.mjs` — all `ok`.
