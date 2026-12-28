# WAVEFORGE — design and module contracts

WAVEFORGE（ウェーブフォージ）は、音楽に合わせて飛んでくる「音晶」を、えらんだ武器で斬る・叩く・打つ・撃つ・受ける
VR リズムアクションです。Meta Quest 3S のブラウザ（WebXR）で動き、一度開けばオフラインで遊べます。
付属のオリジナル曲のほか、自分の曲ファイルを取りこむと、テンポ・ドラム・歌やメロディを解析して譜面を自動で作ります。

This file is the contract between the modules. `js/core/*.js` is the same contract in code — read
`js/core/constants.js`, `js/core/weapons.js`, `js/core/types.js`, `js/core/settings.js` before writing anything.

---------------------------------------------------------------------------------------------------------------

## 0. Pillars

1. **The hit must feel right.** Exact swept collision, timing judged against the sound that is heard, an instant
   answer in light, sound and vibration. Nothing may stutter: 72–90 fps on a Quest 3S.
2. **Many weapons, each a different way to move.** Blade (slash), twin staff (two-handed slash), war hammer (smash),
   gauntlet (punch), pulse blaster (shoot), aegis shield (guard). Each hand can hold a different one.
3. **Beautiful worlds** that breathe with the music without hiding the notes.
4. **Any song.** An uploaded file is analysed on the device (tempo, beat grid, kick / snare / hi-hat, lead melody or
   voice, sections) and becomes a chart that is fun and physically possible for the chosen weapons.
5. **Offline.** No network at run time. No CDN, no web fonts, no external assets. Everything is code-generated or
   in this folder.

**Originality.** This is an original game in the rhythm-action genre. Do not copy the name, look, note design, UI,
sounds, levels or music of any existing game. In particular: no cubes with arrows, no red / blue colour pair, no
plain glowing rods as swords, no neon-corridor stage. Our own visual language is described in §2.

---------------------------------------------------------------------------------------------------------------

## 1. Rules for every module

**Tech**
- Plain ES modules, no build step, no TypeScript, no dependencies except three.js r186 (vendored in
  `js/vendor/`, imported as `import * as THREE from 'three'` — pages map it with an import map; Node resolves the
  npm package of the same version). Do not add npm packages. Do not use `three/addons`.
- Target browser: Meta Quest Browser (Chromium) on Quest 3S; also desktop Chrome / Edge / Firefox.
- Units: metres, seconds, radians. Right-handed, Y up. **The player stands at the origin and faces −Z.**
  Hands: `0` = left, `1` = right.
- Modules marked **pure** must run unchanged in Node 22 and in a Worker: no `window`, `document`, `navigator`,
  `AudioContext` at import time or in their logic.
- JSDoc on every exported function / class. Short file header saying what the file is for. Comments in English.
  Text the player reads is Japanese (plain です・ます or noun phrases), with short English caps labels for flavour
  (PERFECT, COMBO …). Use `FONT_STACK` from constants for canvas text (system fonts only).

**Performance (Quest 3S, WebXR, two eyes)**
- No `THREE.Light`, no shadows, no post-processing, no render-to-texture per frame. All materials are unlit:
  `MeshBasicMaterial` or `ShaderMaterial` with lighting faked in the shader (fresnel rim, gradients, matcap-like
  terms). "Bloom" = additive glow sprites / shells (`glowTexture()` in `js/gfx/common.js`).
- `ShaderMaterial` fragment shaders end with `#include <tonemapping_fragment>` and `#include <colorspace_fragment>`
  (`OUTPUT_GLSL` in `js/gfx/common.js`). Colours are authored as `THREE.Color` (sRGB hex in, linear in shaders).
  The renderer uses `NoToneMapping` and sRGB output.
- Draw-call budget while playing: world ≤ 60, notes + their effects ≤ 50, weapons + trails ≤ 16, HUD + track ≤ 16,
  menus ≤ 24. Triangles: world ≤ 150 k, everything else together ≤ 80 k. Use `InstancedMesh` / `Points` / merged
  geometry for anything that repeats. Pool objects; never create geometries, materials or textures per note.
- No per-frame allocation in hot paths (reuse temp vectors). No per-frame canvas redraws except small HUD
  numbers when they change.
- Fill rate is the tightest budget: few large transparent layers (≤ 2 covering the view at once), cheap fragment
  shaders (≤ 4 noise taps per pixel on big surfaces — bake anything richer into a texture / cube map once at
  build time of the object).
- Everything must be correct in stereo: no screen-space tricks. Billboards: `THREE.Sprite`, `THREE.Points`, or
  facing the camera in the vertex shader with the view matrix.
- `renderOrder` bands: sky −100 · world 0 · track 5 · notes 10 · note effects 20 · weapons 30 · trails 35 ·
  HUD 40 · menus 50 · pointer rays 60. Additive / transparent materials set `depthWrite: false`.

**Working together**
- **Only create or change the files listed as yours in §3.** You may read everything. You may add dev pages
  `dev/<your-module>*.html` and tests `tests/<your-module>*.mjs`.
- If you need something changed in a file you do not own (this document and `js/core/` included), do not edit
  it: work around it inside your files and say so in your final report.
- Other modules are being written at the same time. Do not wait for them and do not import them unless §5 says
  you may; test with small fakes of their documented interface.
- **No git commands that change anything** (`add`, `commit`, `checkout`, `stash`, `reset`, `clean`…). The
  orchestrator commits.
- The machine is shared by about twenty agents on 4 CPU cores: keep tests under a minute, do not leave servers
  or browsers running, never use a fixed port (`serve(0)`), keep screenshots at 1280×720 or smaller.
- Put temporary files (screenshots, renders, logs) in
  `/tmp/claude-0/-home-user-lab/471c2093-dfbe-5ae1-b0b6-35fb55e5e445/scratchpad/<your-module>/`, never in the repo.

**Tools you have**
- `node tools/shot.mjs "<page?query>" <out.png> [--size WxH] [--wait ms] [--ready name] [--eval js] [--xr]` —
  screenshot of any page of this folder in headless Chromium (software WebGL, slow but correct). Look at the
  PNG with the Read tool. `--xr` installs Meta's IWER emulator (Quest 3) before the page loads.
- `tools/serve.mjs` (`serve(port, root)`), `tests/browser.mjs` (`launch()`, `openPage(browser, url, { xr })`).
- `dev/env.html?env=<id>` — the world viewer (see its header for the parameters).
- `ffmpeg` / `ffprobe` are installed (decode / encode audio, `showspectrumpic` for spectrograms).
- Tests are plain scripts: `node tests/<name>.mjs`, print `ok` / `FAIL` lines, exit non-zero on failure.

**Your final report** (your last message; it is all the orchestrator sees): files written; the public API as
you built it and every deviation from this contract; how you verified it (commands and results); known gaps;
requests for other modules.

---------------------------------------------------------------------------------------------------------------

## 2. Art direction — 「鍛えられた光」 forged light

- **Notes are 音晶 (sound crystals)**: faceted, gem-like, with a white-hot core and a coloured body, glowing
  against dark, deep worlds. They are *not* boxes. Colour says which hand: **left = warm** (amber / coral / gold),
  **right = cool** (cyan / ice / mint / violet). Hazards are crimson (`HAZARD_COLOR`). The exact pair comes from
  the palette `{ left, right, accent }` (hex numbers) of the world or of the settings.
- **Shape says which weapon / how to hit** (the kind):
  | kind | name | shape | reads as |
  |---|---|---|---|
  | slash | 刃晶 edge cube | a solid cube, edge 0.40 m (`2 × CUBE.half`, = its collider), slightly bevelled, forged crystal in the hand's colour (dark back → full colour front, bright bevels, faint inner glow); its face to the player carries ONE white-hot wedge with a dark outline plus a broad bar on the entry side, and the cube is rolled about Z so the wedge points where the weapon must travel (diagonals turned 45°); `dir = ANY`: upright cube with a big white dot. Setting `noteShape: 'flat'` keeps the former look: a faceted gem whose flat bevelled-shield face (≈ 0.37 × 0.43 m) shows the same mark on a dark field (ANY: octagon + dot) | "cut the way the wedge points" |
  | smash | 鉱核 ore core | a chunky rock-like polyhedron with glowing cracks and a heavy orbiting ring | "break me hard" |
  | punch | 衝球 impact orb | a smooth glowing sphere with a ring facing the player; ◎ in the middle for a straight punch, a bold straight arrow (white, dark outline) pointing where the fist must travel for hook (→ / ←, E / W) or uppercut (↑, N) | "punch through" |
  | guard | 光弾 bolt | a comet: bright head, long tail, flying straight at the player | "catch on the shield" |
  | shot | 標的 sigil | a flat rotating sigil far away; a ring shrinks onto it and touches it exactly at the hit time | "shoot now" |
  | bead | 音珠 | a small pearl; the beads of a chain are joined by a faint ribbon | "just touch" |
  | mine | 不協和 dissonance | a dark spiked star with a crimson, glitching aura | "do not touch" |
  | wall | 障壁 barrier | a translucent crimson energy slab with a hexagon pattern and bright edges | "get out of the way" |
- **Weapons are forged**: dark gun-metal / obsidian hilts and frames with thin glowing inlays in the hand's
  colour, and a light element (blade, hammer core, knuckle ring, muzzle, shield face). Not plain glowing rods:
  give the blade an edge and a spine, the hammer a mass, the shield a rim.
- **Feedback**: a hit is answered within the same frame — the crystal splits / shatters / bursts along the real
  motion of the weapon, sparks in the hand's colour, a short white flash, a judgement word, a vibration.
- **Worlds**: dark to mid-dark, deep, large in scale, slow in motion; bright detail lives at the sides, above and
  below — never straight ahead in the corridor the notes fly through (§5.6). They pulse with the beat and bloom on
  drops.
- **UI**: dark glass panels with thin luminous edges, generous type, amber / cyan accents; calm, not gamer-neon.

---------------------------------------------------------------------------------------------------------------

## 3. Files and owners

```
index.html, css/app.css, js/ui/dom.js              DOM page: title, library, import, settings   (dom-ui)
manifest.webmanifest, sw.js, img/*, tools/bundle.mjs, tools/icons.mjs, tests/offline.mjs,
  README registration in ../site and ../.github    packaging, offline, lab site                 (infra)
js/main.js, js/game/feedback.js, js/env/index.js, js/core/*, js/gfx/common.js,
  dev/env.html, tools/serve.mjs, tools/shot.mjs, tests/browser.mjs, docs/DESIGN.md   (orchestrator)

js/analysis/*      tests/analysis*.mjs  tools/analyze-file.mjs   song analysis, pure          (analysis)
js/chart/*         tests/chart*.mjs                               chart generator, pure        (chart)
js/game/kinematics.js, session.js, collision.js, scoring.js, bot.js, tests/sim*.mjs   game logic, pure (game-logic)
js/game/view/notes.js   (+ js/game/view/notes-*.js)   dev/notes.html      notes and their destruction   (notes-view)
js/game/view/weapons.js (+ js/game/view/weapons-*.js) dev/weapons.html    weapon models, trails, sparks (weapons-view)
js/game/view/hud.js, js/game/view/track.js             dev/hud.html       HUD, popups, platform, rails  (hud-track)
js/env/forge.js | aurora.js | abyss.js | nebula.js | crystal.js | lantern.js      one world each       (env-<id>)
js/audio/engine.js   tests/audio*.mjs  dev/audio.html      playback, clock, analyser, preview          (audio-engine)
js/audio/sfx.js      tests/sfx*.mjs                        synthesised sound effects, pure             (sfx)
js/xr/rig.js, js/xr/desktop.js   tests/rig*.mjs  dev/rig.html   renderer, XR session, controllers       (xr-rig)
js/ui/vrui.js, js/ui/menus.js    dev/ui.html               in-VR panels and menus                       (vr-ui)
js/store/db.js, js/store/id3.js  tests/db*.mjs  dev/db.html      IndexedDB, tag reading                 (storage)
js/store/library.js  tests/library*.mjs  dev/library.html        song library, import pipeline          (library)
tools/music/*  songs/*  tests/music*.mjs                   the synth, the built-in songs                (music)
```

---------------------------------------------------------------------------------------------------------------

## 4. How it runs

```
scene
 ├─ rig.player (Group at the origin — never moved)   camera, hands[0|1].grip, hands[0|1].aim
 ├─ env.group                                        the world (lobby "forge" or a stage)
 ├─ stage (Group)                                    track, notes, HUD, trails — made by main.js
 └─ menus.group                                      VR panels
```

States (`js/main.js`): `boot → title (DOM page) → lobby (in VR or desktop: forge world + VR menus) → loading →
(lesson →) playing ⇄ paused → results → lobby`; when the energy runs out: `playing → fallen → playing | results`.

- **title**: the DOM page shows the library, import and settings. Buttons: VR で始める / MR で始める (passthrough,
  if supported) / この画面で遊ぶ (mouse or finger) / お手本を見る (one song by the bot).
- **lobby**: the player stands in the forge holding the chosen weapons (they can swing them); the VR menu is in
  front. Choosing a song previews it; PLAY starts loading.
- **loading**: decode the audio, load the analysis, `generateChart(analysis, { difficulty, loadout, seed })`,
  build the stage world, measure the eye height, make `GameSession`.
- **lesson** (`js/game/lesson.js`, `js/game/view/guide.js`): the first time a weapon is played (`settings.hintsSeen`, one key
  for the headset, one for the pointer), or from the weapon panel's れんしゅう. The chosen song plays from its first part with
  a beat; per phrase the ghost (a `Bot` with translucent weapons, holding the start of its stroke) plays a note alone, then
  the player with either hand. The notes are added while it runs (`GameSession.addNote`). B / Y / Esc skips.
- **fallen**: the song runs down and a panel offers to go on from a bar some nine seconds earlier (`GameSession.rewind`
  counts the score again from its log), to restart, or to see the results. A continued run is never stored as a best.
- **playing**: every frame `rig.update → kinematics.update → session.update(audio.songTime, …) → views.update →
  env.update → render`. The song starts after a count-in (song time is negative during it).
  The game runs on display time (`audio.songTime + rig.displayLead`: what is on screen when the frame is shown);
  hit sounds are delayed / pre-scheduled so that they are heard on the note's time (`js/game/feedback.js`), and the
  player's audio / visual offset comes from the calibration (`js/audio/calibration.js`, settings `audioOffsetMs`).
- **paused**: hold B or Y for 0.5 s, or the headset menu / taking the headset off. Menu: つづける / やりなおす /
  やめる. Resuming rewinds nothing; a 3-beat count-in, then audio and notes continue.
- **results**: score, rank, counts, timing; saved as the best of that song + difficulty if better.
- **automatic timing** (`js/game/autotiming.js`, pure; `tests/autotiming.mjs`): during a run `TimingCollector` writes the
  signed error (ms, + = late) of every slash / smash / punch hit into a preallocated array (guards and shots are not the
  player's timing). After the run `decideSongCorrection` (constants `AUTO_TIMING`) moves the song's own offset by
  0.5 × median (≤ 15 ms per run, total ±80 ms) when the run qualifies: not the bot / autoplay, ≥ 24 hits, robust
  spread ≤ 40 ms, median ≥ 3 standard errors and ≥ 8 ms. Setting `autoTiming` (default on) applies it at once,
  else the results screen offers 「この曲を補正」. The engine sees `audioOffsetMs` = global + the song's offset
  (`offsetSettings`, main.js). Qualifying runs are kept in `settings.timingRuns`; when the latest runs of ≥ 3 songs
  agree (same direction, ≥ 10 ms, within 20 ms) the results screen offers to move the global offset by the common
  amount (one tap; same-direction song offsets give it back: `library.mapTimingOffsets(shiftForGlobal)`).
  The song's offset belongs to its analysis: `library.timingOffset / setTimingOffset`; uploads keep it in SongMeta
  `timingOffsetMs` and `prevAnalysis.timingOffsetMs` (it swaps with `restoreAnalysis`, a new analysis starts at 0);
  built-ins in 'kv' `timing|<id>` `{ offsetMs, fp }`, 0 again when the analysis file's fingerprint changes.

Main loop order and who is called is fixed by `js/main.js`; modules never call each other except as §5 allows.
`dt` is clamped to 0.05 s.

---------------------------------------------------------------------------------------------------------------

## 5. Module contracts

### 5.1 Analysis — `js/analysis/` (pure)

```js
// js/analysis/analyze.js
export const ANALYSIS_VERSION = 2;   // 2: the analyser of this release; every stored version-1 analysis is outdated
/** Analyse decoded audio. Synchronous and CPU-heavy: call it in a worker.
 *  input.channels: 1 or 2 Float32Array of equal length (PCM −1..1). onProgress(fraction 0..1, stage: string). */
export function analyze(input: { sampleRate: number, channels: Float32Array[] }, onProgress?): Analysis

// js/analysis/worker.js   — module worker
//   in : { type: 'analyze', id, sampleRate, channels: Float32Array[] }        (buffers are transferred)
//   out: { type: 'progress', id, p, stage } | { type: 'done', id, analysis } | { type: 'error', id, message }

// js/analysis/client.js   — browser helper
/** Copies the channel data, runs the worker (falls back to the main thread if workers fail). Aborting opts.signal
 *  terminates the worker at once and rejects with an AbortError. */
export function analyzeAudioBuffer(audioBuffer: AudioBuffer, onProgress?, opts?: { signal?: AbortSignal }): Promise<Analysis>
```

`Analysis` is defined in `js/core/types.js`. What matters, in this order:
1. **Beat grid** (`beats`, `bpm`, `downbeats`, `meter`): the beat times must sit on the real beats within ±20 ms
   over the whole song, following slow tempo drift (live drummers), with the usual octave choice (prefer
   70–180 BPM). Downbeats: best effort (4/4 assumed unless the evidence for 3/4 is strong).
2. **Percussive onsets** with type (`kick` / `snare` / `hat` / `perc`), strength and stereo pan. Times within
   ±15 ms of the attack. Precision matters more than recall: a note on nothing feels worse than a missing note.
3. **Lead line** (`melody`): note events of the most salient pitched line — the singer when there is one, else
   the lead instrument: onset, duration, pitch, and `vocal` likelihood (use the centre of the stereo image,
   harmonic / percussive separation, the 200 Hz–4 kHz band, vibrato / pitch glide statistics — what works).
   Onsets within ±30 ms; pitch within a semitone is enough (it steers note height and the shape of bead chains).
4. **Sections** with energy and a label (best effort), and the `energy` curve.

Requirements: any sample rate 22.05–96 kHz, mono or stereo, 5 s – 12 min. A 4-minute stereo 48 kHz song in
≤ 15 s on one desktop core and ≤ 400 MB peak; report progress at least every 5 %. Deterministic. Never throws
on silence, noise, DC, clipping or very short input — returns a valid (possibly sparse) Analysis; if no tempo
is found, a 120 BPM grid from 0 with `bpmConfidence = 0`.

Test (`tests/analysis.mjs`) with signals you synthesise (click tracks at several tempi incl. drift, kick / snare /
hat patterns under bass and chords, melodies with vibrato, tempo octave traps, silence, noise) and with real
files decoded by ffmpeg: `../nextmake-mv/src/assets/invest_bgm.mp3`, `ido_score.mp3`, and, when they appear,
`songs/*.ogg` whose ground truth is `songs/*.analysis.json` (see §5.12). `tools/analyze-file.mjs <audio> [out.json]`
decodes any file with ffmpeg, runs `analyze` and prints a summary.

### 5.2 Chart generator — `js/chart/` (pure)

```js
// js/chart/generate.js
/** Deterministic for the same inputs. loadout is already normalised. seed: number | string. */
export function generateChart(analysis: Analysis, opts: {
  difficulty: 'easy'|'normal'|'hard'|'expert', loadout: Loadout, seed?, walls?: boolean, mines?: boolean,
  repeats?: boolean, dynamics?: boolean,
}): Chart
```

`repeats` and `dynamics` default to on (settings `chartRepeats`, `chartDynamics`); with both off the chart is exactly
the one of the generator before them, plus one fix (fingerprint in `tests/chart-repeat.mjs`): on hard / expert, a gap
longer than 2 beats in a loud section that the hand assignment opened by leaving a pick out is closed again with a
candidate one hand can play (`select.js repairGaps`). A repeat leaves out a weak note only where that opens no such gap.

- **repeats** (`js/chart/repeat.js`): the same music gets the same moves. Each bar's detected sounds (16th slot × type,
  lead notes by pitch class) are compared with every earlier bar by weighted overlap (≥ 0.75; the neighbouring bars
  decide between several matches), so two hearings with slightly different onsets still match. Each sound of a repeat
  bar is paired with the sound in the same slot of its source bar (its twin): the selection takes the twins of chosen
  notes first, the hands follow the twin (a weak note is left out rather than turning a repeated phrase round), the
  writer prefers the twin's lane and direction (fully when the hand comes from where it came from the first time),
  bead chains copy hand and sweep. Every playability rule still wins over repetition.
- **dynamics** (`select.js sectionFactors`): each section gets an intensity 0..1 relative to the song (section energy,
  the energy curve over it, its label). Sections below 0.35 are thinned (up to 40 %), and exactly what they give up goes
  to the sections above 0.6 (by intensity², at most ×1.1 of the full-energy target), so the average density is kept;
  inside a section the energy curve shifts the windows by up to ±20 %.
- **openings** (easy / normal, `select.js OPEN_*`, `CALM_GAP`): a quiet intro keeps at least 62 % / 50 % of the full density for
  16 s, the first note comes within the first two bars where there is any sound, and no wait is longer than about 2.2 / 1.6 s
  in the opening and 3.2 / 2.4 s after it. Always on sounds of the song; hard and expert are written as before.

`Chart` is defined in `js/core/types.js`; numbers in `js/core/constants.js` (`DIFFICULTIES`, `GRID`, `DIR`).
The chart is made **for the loadout**: `note.kind = kindForHand(loadout, note.hand)`, and each hand's part is
written for its weapon:

- **slash** (blade, staff): flowing cuts. Keep parity (a down-cut is followed by an up-cut of the same hand
  unless there is time to reset), directions that a wrist can do, no arm tangles (left hand mostly in columns
  0–2, right in 1–3; crossing only on purpose and with time), doubles (both hands at once) on strong accents.
  For the **staff** both ends are on one rigid rod: prefer strict left-right alternation, opposite
  directions for simultaneous notes (one end up, the other down), wide positions; never the same side twice
  faster than a half turn allows.
- **smash** (hammer): fewer, heavier notes on kicks, snares and accents (about 60 % of slash density), mostly
  `dir = ANY` or `S`, rows 0–1, with room to wind up; doubles on big accents.
- **punch** (gauntlet): boxing combinations — straights (`ANY`) in the middle columns at chest / head height,
  hooks (`E` for the left hand travelling right, `W` for the right hand) on the outer columns, uppercuts (`N`)
  low; alternate hands; density like slash.
- **shot** (blaster): targets on the far wall (`x` 0..3, `y` 0..2 spread wide); needs aiming time: about 55 %
  of slash density, consecutive targets of one hand not too far apart at speed; `dir = ANY`.
- **guard** (shield): bolts to catch; `dir = ANY`; positions move smoothly (a shield is carried, not swung);
  density about 70 % of slash.

What the music gives: kicks and snares are the backbone; hats fill streams on higher difficulties; the lead
line (`melody`, especially `vocal` notes) gives note **height** (pitch → row, contour → left / right movement)
and, for sustained notes, **bead chains** that sweep along the pitch contour (beads every 1/4 beat or so, 3–12
per chain; the first bead may coincide with a normal note). Louder / denser sections get more notes; breaks
get space, beads and (hard / expert, if `walls`) barriers to dodge; drops begin with a double. `mines` (hard /
expert only, if enabled) are rare and never where the natural swing path passes. Stereo `pan` may nudge the
column. Notes sit on the detected onsets (the sound the player hears), never on a grid point with no sound,
except a plain beat-following fallback where the analysis is empty.

Playability rules (test them in `tests/chart.mjs` on many seeds and synthetic analyses, for every difficulty ×
several loadouts): per-hand minimum gap by kind and difficulty; hand travel between consecutive notes within
human speed; no note of one hand inside the other hand's swing at the same instant; no notes inside or right
behind a wall; first note ≥ 2 s after the start; average / peak density within the `nps` of the difficulty
(scaled per kind); `stats.maxScore` equals what `js/game/scoring.js` would give for all-perfect play (formula
in `constants.SCORE`: points per note `100 × multiplier`, per bead `10 × multiplier`, multiplier from the combo
at that moment, beads count for the combo). Also emit `events`: a `beat` event per beat (with `downbeat`),
`section` at section starts, `drop` / `build` where the energy jumps, `accent` on the strongest hits.

### 5.3 Game logic — `js/game/` (pure; uses three.js math only)

```js
// js/game/kinematics.js — where the weapons are, from the hand poses
export class WeaponKinematics {
  setLoadout(loadout: Loadout): void
  /** hands: two HandInput-like objects (connected, position, quaternion, aimPosition, aimQuaternion, triggerDown). */
  update(dt: number, hands, opts?: { bladeTiltDeg?: number }): void
  hands: [WeaponState, WeaponState]                 // see types.js; reused objects
  staff: { active: boolean, center: Vector3, axis: Vector3 }   // only meaningful for the staff loadout
  reset(): void                                      // forget the motion history (after a pause)
}

// js/game/session.js — one run of one chart
export class GameSession extends Emitter {
  constructor(opts: { chart: Chart, eyeHeight: number, speedScale?: number, noFail?: boolean })
  /** Advance to songTime (seconds; may be negative during the count-in). head.position is world space. */
  update(songTime: number, dt: number, kinematics: WeaponKinematics, head: { position: Vector3 }): void
  entities: Entity[]           // everything alive right now (order not guaranteed)
  score: ScoreState            // mutated in place
  state: 'running' | 'failed' | 'finished'
  results(): Results
}

// js/game/scoring.js — the score rules as pure functions (the chart generator's maxScore must agree)
export function multiplierForCombo(combo): number
export function rankForPercent(percent, failed?): string
export function maxScoreOf(chart): number

// js/game/bot.js — a perfect player (demo mode, tests, and proof that a chart is playable)
export class Bot {
  constructor(opts: { chart: Chart, eyeHeight: number, speedScale?: number, bladeTiltDeg?: number })
  update(songTime: number, dt: number): void
  hands: [HandInput-like, HandInput-like]   // connected, position, quaternion, aimPosition, aimQuaternion, trigger, triggerDown
  head: { position: Vector3 }
}
```

Session events (payload types in `types.js`):
`spawn` Entity · `despawn` Entity (always the last event of an entity) · `hit` HitInfo · `bad` BadInfo ·
`miss` `{ entity }` · `collect` `{ entity, hand, point, points }` (bead) · `shot` `{ hand, origin, dir, end, entity|null }`
(every trigger pull of a blaster) · `wall` `{ entity, inside }` (head entered / left a barrier) ·
`combo` `{ combo, multiplier, broke }` · `multiplier` `{ value, up }` · `cue` ChartEvent (at its time) · `fail` `{}` ·
`finish` `{ results }`.

Rules (numbers in `constants.js`):
- Melee notes move at `chart.speed × speedScale` along +Z, are at `HIT_Z[kind]` at `note.t`, appear `chart.lead`
  seconds before (scaled so the spawn distance stays the same when the speed changes) and are a miss once they
  cannot be reached any more. Shot targets fly in and hover at `(shotX, shotY, HIT_Z.shot)`; they can be hit
  within `TIMING.window` of `t`. World x / y from `laneX` / `laneY(row, eyeHeight)`.
- **slash**: the blade swept over the frame (previous → current segment, sub-stepped against the moving note)
  touches the note's cube — an oriented box of half edge `CUBE.half`, rolled about Z by `cubeAngle(dir)` like the
  drawn cube (`sweepWeaponBox`; the wrong hand must reach its core, half edge × `WRONG_HAND_CORE`). With the setting
  `noteShape: 'flat'` (GameSession option `noteShape`) it is the sphere `RADIUS.slash` instead. Right hand's blade for right notes. The contact velocity projected on the player's
  XY plane must be within `SLASH.maxAngle` of `note.dir` (any direction for `ANY`) and at least `SLASH.minSpeed`;
  otherwise `bad` (`direction` / `speed`); the wrong hand's weapon → `bad` (`hand`). Quality = 0.55 timing + 0.25
  centring (distance of the cut from the centre ÷ `CUBE.half`, or ÷ the radius for flat notes) + 0.2 power.
- **smash**: head sphere vs note sphere, speed ≥ `SMASH.minSpeed` (else `bad: speed`). Quality = 0.55 timing + 0.45 power.
- **punch**: fist sphere vs note sphere; the speed along the required direction (−Z for `ANY`, ±X for `E` / `W`,
  +Y for `N`) ≥ `PUNCH.minSpeed`. Quality = 0.55 timing + 0.45 power.
- **guard**: the bolt meets the shield disc while the disc faces it (`GUARD.minFacing`); a contact from behind /
  edge-on is a `bad: facing`. Quality = 0.6 + 0.25 centring + 0.15 bash (shield moving towards the bolt).
- **shot**: on `trigger`, the active target of that hand closest to the beam within `SHOT.aimDeg` and
  `TIMING.window` is hit. Quality = 0.65 timing + 0.35 aim. A pull with no target is only a `shot` event.
- **beads**: any contact of that hand's weapon collider (blade segment / head / fist / disc; for a blaster the
  beam within 3° — no trigger) collects; a missed bead costs nothing but ends its chain's bonus.
- **mines**: any weapon contact → `bad` (`mine`). **walls**: while the head sphere is inside → energy drains,
  combo breaks once on entry.
- Judgement by `|timingError|`: perfect / great / good (`TIMING`). Points, combo, multiplier, energy, rank:
  `SCORE`, `ENERGY_RULES` (by difficulty; easy has a floor and never fails). `fail` when energy reaches 0 (unless `noFail`); `finish` after the last entity is resolved
  and the song time passed `chart.duration` (or 2 s after the last entity if the audio is longer).
- A note hit on the very frame it is also touched by the other hand: the correct hand wins.

`tests/sim.mjs` (Node): charts made by hand → the Bot plays them through `WeaponKinematics` + `GameSession` at
72 Hz and at 30 Hz frame rates: every note `perfect` or `great` for every kind and loadout (incl. staff and
mixed), beads collected, walls dodged, mines untouched; and scripted wrong play gives the expected `bad` /
`miss`. When `js/chart/generate.js` exists, also run generated charts for all difficulties.

### 5.4 Game views — `js/game/view/` (browser)

All views take `palette = { left, right, accent }` (hex numbers) and follow §2. They own a `group` that
`main.js` adds to the stage. `bind(session)` subscribes to the session events they need; `unbind()` undoes it.

```js
// notes.js — every Entity as a mesh, and its ending
export class NoteViews {
  constructor(opts: { palette, quality: 'high'|'low', noteShape?: 'cube'|'flat' })
  group: THREE.Group
  bind(session): void; unbind(): void
  update(dt: number, songTime: number): void   // follow entity.pos / timeToHit / life; animate effects
  setPalette(palette): void
  setNoteShape(shape: 'cube'|'flat'): void     // settings.noteShape, live (main.js also sets session.noteShape)
  clear(): void                                // drop everything at once (quit, restart)
  dispose(): void
}
```
- Listens to `spawn`, `hit`, `bad`, `miss`, `collect`, `despawn`. Reads `entity.pos`, `.kind`, `.hand`, `.dir`,
  `.strength`, `.life`, `.timeToHit`, `.radius`, `.box` (walls). Visual size ≈ the collider radius.
- Entrance: notes materialise at the spawn distance (scale / glow in), no popping.
- Endings: **slash** → the crystal is really cut in two along `HitInfo.normal` through `HitInfo.point`; the
  halves fly apart with the blade's velocity and dissolve; **smash** → shatters into chunks thrown along the
  hammer's velocity, with a shock ring; **punch** → bursts forward; **guard** → the bolt splashes on the shield
  into sparks; **shot** → the sigil breaks into shards; **bead** → a small pop; **bad** → a dull grey crumble;
  **miss** → fades with a crimson tint as it passes; **mine** hit → a dark burst with crimson glitch.
- The slash crystal must make `dir` readable at 20 m and at 15 m/s. The shot sigil shows its timing ring from
  `timeToHit`. Stronger notes (`strength`) are a little larger / brighter.

```js
// weapons.js — what the player holds
export class WeaponViews {
  constructor(opts: { rig, palette, quality })   // uses rig.hands[i].grip / .aim (Object3D) to hang models
  group: THREE.Group                             // world-space things: trails, the staff, beams, sparks
  setLoadout(loadout: Loadout | null): void      // null = empty hands
  bind(session): void; unbind(): void            // hit / bad / shot / collect → flashes, sparks, recoil, beams
  update(dt: number, kinematics: WeaponKinematics): void   // trails from the weapon states; staff placement
  setPalette(palette): void
  dispose(): void
}
```
- Models match `WEAPONS[id].geom` exactly (blade from `start` to `start + length` along grip −Z, tilted by
  `settings.bladeTiltDeg` — passed via `setTilt(deg)`; hammer head centre at `headCenter`; shield disc centre /
  normal / radius; blaster on the aim space with the muzzle at `geom.muzzle`; staff placed in world space from
  `kinematics.staff`). Left weapons use `palette.left`, right `palette.right`.
- Trails: a ribbon behind blades and hammer heads whose length and brightness follow speed; a streak behind fast
  fists. Blaster: a beam + muzzle flash on `shot`, a hit flash at `end`. Shield: a ripple where a bolt lands.

```js
// hud.js — numbers the player reads while playing
export class Hud {
  constructor(opts: { palette })
  group: THREE.Group
  bind(session): void; unbind(): void
  update(dt: number, state: { songTime: number, duration: number, score: ScoreState }): void
  showBanner(title: string, sub?: string, seconds?: number): void   // song title at the start, "FULL COMBO" …
  showCountdown(n: number | null): void                              // 3, 2, 1 (null hides)
  setPalette(palette): void; setVisible(v: boolean): void; dispose(): void
}
// track.js — the player's platform and the timing guides (part of the game, the same in every world)
export class Track {
  constructor(opts: { palette, eyeHeight: number })
  group: THREE.Group
  setLoadout(loadout): void          // a strike marker per hand at HIT_Z[kind] (shot: none; show aiming help instead)
  setEyeHeight(h: number): void
  update(dt: number, frame: EnvFrame): void     // beat pulses run along the rails and arrive on the beat
  setPalette(palette): void; setVisible(v: boolean): void; dispose(): void
}
```
- HUD: combo and multiplier (with progress to the next step) on the left of the corridor, score + live rank /
  percent on the right, energy as a bar under the corridor, song progress as a thin arc; all about 6–9 m away,
  outside the note lanes, readable in a glance, calm. Judgement words (PERFECT / GREAT / GOOD / BAD / MISS) pop
  near the hit point and float away — small, never covering the next notes. Combo milestones flare.
- Track: a round forged platform under the player (radius ≈ 1.3 m), two thin rails of light running forward
  along the outer lanes, soft markers where each hand's notes are meant to be met, pulses that travel down the
  rails and arrive exactly on each beat. Subtle: it must work on top of every world.

### 5.5 Feedback — `js/game/feedback.js` (orchestrator)

Maps session events to `audio.sfx(…)` and `hand.pulse(…)`. Nothing for you to do; the sound names are in §5.7.
Feel: `hitStrength(kind, quality, power)` (0 = graze, 1 = hard clean hit; `HitInfo.power` 0..1 is the swing power the
session already computes, absent for shots) scales the hit level over 4 dB, adds `spark` (bright) and, for the hammer,
`thump`, and scales haptic strength / length; the views scale debris with `debrisScale()`. A miss calls
`audio.muffle()` (`settings.missMuffle`). Combo 25 / 50 / 100 / every 100 plays `milestone` and calls
`onMilestone` (main.js sends the world a `combo` event). `setAnalysis(analysis)` estimates the key
(`js/audio/key.js`, pure); when confident and `settings.tunedHits`, every hit adds `chime` at the pentatonic degree
nearest to the melody at the note's time. All layers share the hit sound's delay; nothing allocates per hit.

### 5.6 Worlds — `js/env/<id>.js` (browser)

```js
/** Build the whole world now (may take up to ~1 s; bake textures / cube maps here, never per frame). */
export function create(ctx: { renderer: THREE.WebGLRenderer, quality: 'high'|'low', palette }): Environment
```
`Environment`, `EnvFrame`, `EnvEvent` are in `types.js`. The registry `js/env/index.js` has each world's id,
names and palette. One module, self-contained (plus `js/gfx/common.js` if useful).

- The player is at the origin, eyes ≈ 1.6 m, facing −Z, standing on the game's own small platform (drawn by
  `track.js`, radius 1.3 m at y = 0 — leave that spot empty; put your ground / depth below it or let the
  platform float).
- **The corridor is sacred**: nothing of yours inside `|x| < 2.4 + 0.04·|z|`, `0.1 < y < 3.4 + 0.05·|z|`,
  `−90 < z < 2`. And what is seen *through* it, straight ahead around eye height (a cone of ≈ 12° around −Z),
  must be dark and calm: a deep gradient, far soft shapes — no bright or busy detail, no flicker. Notes in warm
  and cool colours must stay readable against it at all times, also on drops. Put the spectacle to the sides
  (30–90° off axis), above and below, and far away. Test with `dev/env.html?env=<id>&notes=1`.
- Scale: this is VR. Give depth cues at several distances (near 5–15 m, mid 30–100 m, far 300 m+), a horizon or
  an anchor so the player feels grounded, and a sky / backdrop all around (the player will look everywhere,
  also behind and down).
- Motion: slow and smooth. No camera shake, no strobing, no full-screen flashes (comfort). Beat response is a
  swell of light (`frame.beatPulse`, `bass`), not a blink.
- React to `frame` (bands, beat, `energy`, `intensity`) and to events: `beat` (accent downbeats), `section`
  (shift the mood with its energy), `build`, `drop` (the big bloom: more light, more motion, for a few
  seconds), `hit` (a tiny answering glint in the hand's colour, optional), `miss`, `combo`, `fail` (the world
  dims), `clear` (a calm celebration). With `playing = false` the world idles (lobby / paused).
- Budget: ≤ 60 draw calls, ≤ 150 k triangles, ≤ 12 MB of textures, built in ≤ 1.5 s on desktop. `quality:
  'low'` (Quest) must hold 72 fps: halve particle counts, drop the most expensive layer. Sky: one dome or cube
  with a cheap shader, or a cube map baked once at build time with `THREE.CubeCamera` / a render target (then
  rich detail costs nothing per frame). Use `renderOrder = -100`, `depthWrite: false` for the sky.
- `dispose()` frees everything.

The six worlds (ids, names and palettes are fixed in `js/env/index.js`):
- `forge` 音の鍛冶場 (lobby): a round open workshop floating among stars; behind the menu a great "wave forge" — a
  ring-shaped furnace whose molten core is a slow audio-reactive plasma; anvils, hanging chains, racks,
  embers rising, warm metal near, cold stars far. Calm when idle. Menus float 2–3 m in front of the player
  (keep −35°…+35° yaw, 0.6–2.4 m height, 1.5–4 m distance free and not too bright behind).
- `aurora` 極光の社: a frozen lake at night; mountains; rows of tall shrine-like gates / standing stones to both
  sides receding into the distance; curtains of aurora across the sky that surge with the music; stars;
  drifting snow; the ice mirrors the lights.
- `abyss` 深海の庭: deep water; shafts of light from far above; glowing jellyfish that pulse with the beat;
  kelp and coral silhouettes; marine snow; now and then something huge passes far away.
- `nebula` 星雲航路: open space; a baked nebula all around; a ringed planet to one side; a pulsar whose beams
  turn with the bars; streams of asteroids / light; on drops the stars streak.
- `crystal` 水晶洞: an immense cave; giant crystals that light up in waves with the music; glow-worm ceiling;
  a still underground lake; drifting motes.
- `lantern` 天灯の空: dusk above a sea of clouds; thousands of paper lanterns rising slowly, brightening with
  the beat; distant floating peaks and pagoda silhouettes; a huge soft moon to one side; first stars.

### 5.7 Audio — `js/audio/engine.js` (browser), `js/audio/sfx.js` (pure)

```js
export class AudioEngine extends Emitter {
  constructor(opts?: { settings?: Settings })      // follows musicVolume / sfxVolume / audioOffsetMs when given
  ctx: AudioContext                                 // created suspended; unlock() in a user gesture
  unlock(): Promise<void>
  decode(data: ArrayBuffer): Promise<AudioBuffer>   // rejects with a readable Error when the format is unsupported
  setSong(buffer: AudioBuffer | null): void
  /** Start the song so that songTime = from at ctx time now + delay. During the delay songTime is from − remaining. */
  play(opts?: { from?: number, delay?: number }): void
  pause(): void; resume(opts?: { delay?: number }): void; stop(): void
  readonly songTime: number     // seconds of the song that the player HEARS now: smooth (≤ 1 ms jitter), monotonic,
                                // compensated for ctx.outputLatency / baseLatency and settings.audioOffsetMs
  readonly duration: number; readonly playing: boolean; readonly paused: boolean
  // event 'ended' when the song has played to its end
  sfx(name: string, opts?: { gain?: number, pan?: number, rate?: number, delay?: number }): void   // fire and forget
  startPreview(url: string, opts?: { at?: number /* 0..1 of the song */, seconds?: number }): void  // menu preview, fades in / out, loops the excerpt
  stopPreview(): void
  bands(): { bass: number, mid: number, treble: number, level: number }   // 0..1, smoothed, of whatever is playing (song or preview)
  muffle(): void        // a miss: the music low-passes below 1 kHz and back in ≈ 0.5 s (−1.5 dB); a run holds, recovers once.
                        // The filter rests at Nyquist = exact pass-through, so it adds no latency (js/audio/muffle.js)
  dispose(): void
}

// js/audio/sfx.js (pure): the sound effects as rendered samples
export const SFX_NAMES: string[]
/** Render every effect at this sample rate (mono Float32Array each, peak ≤ 0.9). Deterministic. Takes < 300 ms. */
export function renderSfx(sampleRate: number): { [name: string]: Float32Array }
```
Sound names: `slash`, `slash_perfect`, `smash`, `smash_perfect`, `punch`, `punch_perfect`, `guard`,
`guard_perfect`, `shot_fire`, `shot_hit`, `shot_perfect`, `bead`, `bad`, `miss`, `mine`, `wall`, `swing`
(whoosh), `combo_up` (multiplier step), `combo_break`, `ui_hover`, `ui_click`, `ui_back`, `ui_toggle`,
`count` (count-in tick), `go`, `fail`, `clear`, `rank` (results reveal), `new_best`; feel layers: `spark` (a strong
hit's brightness), `thump` (strong smash), `chime` (tuned tonal layer at MIDI 85, played with a playbackRate),
`milestone` (combo milestone shimmer, root C6).
Character: forged — metal, glass, crystal, weight. Hits are short (60–250 ms), bright, satisfying on top of
loud music without masking it (leave 80–300 Hz to the song's kick and bass; hammers may thump). `*_perfect`
adds a sparkle / octave. No sample files: pure DSP (oscillators, noise, filters, envelopes, short reverbs).
The engine turns them into AudioBuffers at start and plays them with no added latency. Each of `slash`,
`smash`, `punch`, `guard`, `shot_hit`, `bead` should tolerate `rate` 0.9–1.15 for variation.

### 5.8 XR rig — `js/xr/rig.js`, `js/xr/desktop.js` (browser)

```js
export class XRRig extends Emitter {
  constructor(opts: { container: HTMLElement, settings?: Settings, quality?: 'high'|'low' })
  renderer: THREE.WebGLRenderer    // alpha: true, antialias, sRGB, NoToneMapping, xr.enabled, 'local-floor'
  scene: THREE.Scene; camera: THREE.PerspectiveCamera (near 0.05, far 4000); player: THREE.Group (camera + hands)
  hands: [HandInput, HandInput]    // types.js — always two objects; `connected` says whether they are live
  head: { position: Vector3, quaternion: Quaternion }   // world, updated each frame
  mode: 'none' | 'vr' | 'ar' | 'desktop'
  support(): Promise<{ vr: boolean, ar: boolean }>
  enter(mode: 'vr' | 'ar' | 'desktop'): Promise<void>   // call from a user gesture; 'ar' = passthrough (immersive-ar)
  exit(): Promise<void>
  /** Runs loop(dt, time) every frame (XR or window), after the rig has updated poses and buttons. */
  start(loop: (dt: number, time: number) => void): void
  /** Drive a hand from code (demo bot, tests). Pose is world space; null gives the hand back to the controller. */
  setOverride(hand: 0|1, pose: { position, quaternion, aimPosition?, aimQuaternion?, trigger?: number } | null): void
  // events: 'enter' { mode } · 'exit' {} · 'blur' {} (headset menu opened / headset off) · 'focus' {}
}
```
- Controllers by `inputSource.handedness`; grip and target-ray spaces → `hand.grip` / `hand.aim`; buttons from
  the gamepad (xr-standard: 0 trigger, 1 squeeze, 3 thumbstick, 4 A/X, 5 B/Y; axes 2 / 3 = stick), edges per
  frame; `pulse()` through `gamepad.hapticActuators` / `vibrationActuator`, scaled by `settings.haptics`.
  Hands that are not tracked: `connected = false`, poses keep their last value.
- Session: `immersive-vr` (or `immersive-ar`), `local-floor`, optional `bounded-floor`; fixed foveation on;
  frame-buffer scale 1.0 (`quality: 'low'` may use 0.9). `visibilitychange` → `blur` / `focus`.
- Desktop mode (`js/xr/desktop.js`): the window is the view from the eye (0, 1.6, 0), FOV ≈ 80°; the mouse is
  the right hand: aim ray through the cursor, grip 0.45 m along it, left button = trigger, wheel = stick y;
  right-drag looks around (clamped); keyboard Esc = B. The left hand is not connected. `setOverride` works in
  every mode (the grip / aim objects follow the override so weapon models move).
- Playing with a mouse or a finger (`js/game/pointer.js`): one cursor is both hands. The session judges the line of sight
  through the cursor (`WeaponState.soft`: a wrong or slow stroke is ignored, not `bad`), clicks clear hammer / fist / shot
  notes, the other half of a double follows; the poses the player sees go through `setOverride`. The eye stands 0.6 m behind the
  player's place (1.6 m on an upright phone), closing frames show when a note arrives, walls are left out.
- Test with `tools/shot.mjs --xr` / `openPage(…, { xr: true })`: IWER's `__xrd.controllers.left/right`.

### 5.9 VR menus — `js/ui/vrui.js`, `js/ui/menus.js` (browser)

```js
export class Menus extends Emitter {
  constructor(opts: { rig, audio, library, settings })
  group: THREE.Group
  /** screens: 'songs' | 'loading' { title, sub } | 'pause' | 'results' { results, song, newBest } | 'message' { title, text } */
  show(screen: string, data?: object): void
  hide(): void
  readonly visible: boolean
  setProgress(p: number, label?: string): void     // loading screen
  update(dt: number): void                          // pointer rays from rig.hands[i].aim, hover, click (trigger), scroll (stick y)
  dispose(): void
}
```
Events: `play` `{ songId, difficulty, loadout, envId }` · `resume` · `restart` · `quit` · `back` (results → songs) ·
`loadout` `{ loadout }` (changed; main puts the weapons in the player's hands) · `preview` `{ songId | null }`.
Settings are written straight to `settings` (which persists and emits `change`).

- `vrui.js`: a small kit — panels drawn on canvases (redrawn only when their content changes), laid out in
  world space on a gentle arc 2.2–2.6 m from the player, centre ≈ 1.45 m high; widgets: button, toggle, tabs,
  slider, scrolling list, card grid, text, progress bar; two laser pointers (both hands work; the ray shows
  only for a hand that points at a panel), hover highlight, click with the trigger, `audio.sfx('ui_hover' /
  'ui_click' / 'ui_back' / 'ui_toggle')`, a light `hand.pulse` on hover / click. Text ≥ 28 px on a 1024-wide
  canvas per metre of panel: must be readable in the headset.
- `songs` screen (the heart of the lobby): the song list (built-in and uploaded, with title, artist, BPM,
  length, best rank; a spinner / "解析中" for songs being analysed; scroll with the stick or by dragging), the
  chosen song's detail, difficulty (4), loadout — presets as cards with a drawing of each weapon plus
  left / right hand pickers for free mixing, with the weapon's one-line how-to (`WEAPONS[id].how`) — world
  (`おまかせ` = the song's own, or one of the five stages), options (noFail, walls, mines, speed, palette), a big
  **PLAY**. A second panel / tab for settings: volumes, timing offset (±200 ms), eye height auto / manual, blade
  tilt, vibration. Reads `library.list()` (re-reads on its `change` event), `ENVIRONMENTS`, `LOADOUT_PRESETS`,
  `DIFFICULTIES`, `PALETTES`. Remembers choices in `settings` (`loadout`, `difficulty`, `envId`).
- `results`: rank (big), score, percent, max combo, FULL COMBO, perfect / great / good / bad / miss, early / late
  bar, new-best mark; もう一度 / 曲をえらぶ.
- The same menus are used in desktop mode with the mouse (the rig provides the right hand).

### 5.10 DOM page — `index.html`, `css/app.css`, `js/ui/dom.js` (browser)

`index.html` has the import map (`three` → `./js/vendor/three.module.min.js`), `<link rel="manifest">`,
`<div id="stage">` (the rig puts its canvas there, behind the page), the page itself, and exactly this tag at
the end: `<script type="module" src="js/main.js"></script>`.

```js
export class DomUI extends Emitter {
  constructor(opts: { root: HTMLElement, library, settings, audio })
  setSupport(s: { vr: boolean, ar: boolean }): void    // enables the buttons, explains when VR is missing
  setVisible(v: boolean): void                          // hidden while in VR / desktop play
  toast(text: string): void
}
```
Events: `enter` `{ mode: 'vr' | 'ar' | 'desktop' }`.
Page (Japanese, phone-to-desktop responsive, comfortable in the Quest browser's 2D window, big touch targets):
title and one-line pitch; the three start buttons; **曲ライブラリ** — built-in and uploaded songs (title, artist,
BPM, length, best ranks; rename, delete, re-analyse, 「前の解析に戻す」/「新しい解析に戻す」 for uploads, chips 「旧い解析」 /
「前の解析を使用中」; above the lists a banner 「解析が新しくなりました — N 曲が前の解析のままです」 + 「まとめて解析し直す」, while
running 「3 / 24 曲 — 曲名」 + 「中止」, then a note with 「すべて前の解析に戻す」; below the uploads 「すべての曲を解析し直す」 with an
inline confirmation); **曲を追加** — two separate cards: ① 「音源だけを追加」 (file picker `accept="audio/*"`,
multiple → `importFile`) and ② 「音源＋解析ファイルを追加」 (audio + `.json`, multiple → `pairFiles` →
`importWithAnalysis`; audio without a file offers 「この端末で解析して追加」, a file without audio says 「音源が見つかりません」);
a drop anywhere goes to ② when a .json is among the files or it lands on card ②, else to ①; cards show a chip
「端末で解析」 / 「解析ファイル（name）」 (+ 「時刻を ±N ms 補正」) and the menu has 「解析ファイルを書き出す」 (all songs) and,
for file songs, 「この端末の解析で置きかえる」 (asks first); each import shows its stages and progress (保存 → デコード → 解析 %) and ends as a
ready card or a clear error; storage use and a 「保存を保護」 (persist) state; settings (same keys as the VR
settings); a short how-to with the six weapons; offline status ("オフラインで遊べます" once the service worker
controls the page). Uses only `library` / `settings` / `audio` methods of this contract.

### 5.11 Store — `js/store/db.js`, `js/store/id3.js`, `js/store/library.js` (browser)

```js
// db.js — a thin promise wrapper over one IndexedDB database 'waveforge' (version 1)
// stores: 'songs' (keyPath 'id': SongMeta), 'audio' (key = song id: Blob), 'analysis' (key = song id: Analysis),
//         'scores' (key = `${songId}|${difficulty}`: SongBest), 'kv' (misc)
export const db: {
  get(store, key): Promise<any>; put(store, value, key?): Promise<void>; delete(store, key): Promise<void>;
  getAll(store): Promise<any[]>; keys(store): Promise<any[]>; clear(store): Promise<void>;
  estimate(): Promise<{ usage: number, quota: number }>; persist(): Promise<boolean>; persisted(): Promise<boolean>;
}
// id3.js (pure): title / artist from the first bytes of a file (ID3v2.2–2.4 text frames, incl. UTF-16; MP4 ©nam / ©ART;
// Vorbis comments in Ogg / FLAC): best effort, never throws
export function readTags(bytes: Uint8Array): { title?: string, artist?: string }

// library.js
export class Library extends Emitter {
  constructor(opts: { audio: AudioEngine, analyze?: (audioBuffer, onProgress) => Promise<Analysis> })  // default: analyzeAudioBuffer
  init(): Promise<void>                       // built-in songs from songs/index.json + uploaded songs from the db
  list(): SongMeta[]                          // built-in first (their order), then uploads, newest first
  get(id): SongMeta | null
  getAudioData(id): Promise<ArrayBuffer>      // the file's bytes (fetch for built-in, db for uploads)
  getAudioUrl(id): Promise<string>            // a URL an <audio> can play (relative URL or object URL — cached per song)
  getAnalysis(id): Promise<Analysis>
  importFile(file: File): Promise<SongMeta>   // saves, decodes, analyses; emits 'progress' and 'change'; resolves when ready
  importWithAnalysis(audio: File, analysis: File | object): Promise<SongMeta>  // audio + .wfa.json: no analysis here;
                                              // checks the file strictly, decodes once (length within 1 s, else rejects and stores
                                              // nothing), auto-aligns a constant offset (±80 ms, kick/snare vs an onset envelope of the
                                              // first 90 s; applied when the peak is clear and ≥ 8 ms → info.alignedMs); listed only when
                                              // ready; progress 'saving' → 'decoding' → 'done'; same one-at-a-time queue; e.problems
  exportAnalysis(id): Promise<{ fileName, blob }>  // '<title>.wfa.json' of any song (built-in too)
  pairFiles(files: File[]): Promise<{ pairs: {audio, analysis}[], audioOnly: File[], analysisOnly: File[] }>
                                              // by audio.fileName in the file, else equal base name (case, extensions, '.wfa'
                                              // ignored), else exactly one of each (also exported as a module function)
  reanalyze(id, { signal? }?): Promise<SongMeta|void>; remove(id): Promise<void>; rename(id, { title?, artist? }): Promise<void>
  reanalyzeAll({ only: 'outdated'|'all' }): Promise<{ total, done, ok, failed, cancelled, ids }>  // one at a time; skips built-in
                                              // and file songs; a second call returns the running one
  cancelReanalysis(): boolean; reanalysisState(): { running, total, done, ok, failed, cancelled, current } | { running: false, last }
  restoreAnalysis(id): Promise<SongMeta>      // swap current ⇄ previous analysis (reversible)
  restoreAll(): Promise<number>               // every song on its newer analysis that has a previous one goes back
  outdatedCount(): number; setHold(on: boolean): void  // held (main.js, during a run): no analysis job starts
  saveResult(id, results: Results): Promise<{ newBest: boolean, best: SongBest }>
  // events: 'change' {} (the list or any song changed) · 'progress' { id, stage: 'saving'|'decoding'|'analyzing'|'done'|'error', p: 0..1, message?, keep? }
  //         · 'reanalysis' (reanalysisState())
}
```
- `songs/index.json`: `[{ id, title, artist, genre, file, analysis, duration, bpm, env, hue }]` (paths relative
  to `songs/`). Built-in analyses are fetched (any version 1 … current is accepted); uploaded ones are in the db.
  On `init()` only interrupted imports and uploads without an analysis are analysed in the background. An upload
  whose stored analysis has an older `version` than `ANALYSIS_VERSION` is only marked: SongMeta `analysisVersion`,
  `outdated` (derived). Re-analysis (`reanalyze` of a ready song, `reanalyzeAll`) runs while the song stays 'ready'
  and playable, then swaps in ONE IndexedDB transaction (`db.batch`): the replaced analysis becomes the previous one,
  stored without a schema change in 'analysis' under `${id}#prev` and described by SongMeta `prevAnalysis
  { version, analyzedAt, source, analyzerName?, bpm, info }`; the current one has `analyzedAt`. A failure or cancel
  changes nothing. `usingPrevious` (derived) = the kept one is the newer; a song put back on its older analysis after
  its previous one reached the current version is not `outdated`.
- Import: reject files over 80 MB or longer than 12 minutes with a readable Japanese message; the title from
  tags, else the file name; id `u-` + time + random; the song appears at once with status `analyzing`, and
  survives a reload in that state (then the analysis restarts). Free the decoded buffer after the analysis.
- SongMeta (uploads) also has `analysisSource: 'device' | 'file'`, `analyzerName` (file), `fileName`, `bytes`,
  `info.alignedMs` (file, when aligned) and `contentHash` (first 16 hex of the SHA-256 of the audio file; a hash of
  name + size without crypto.subtle; computed in the background at `init()` for older uploads). js/main.js seeds the
  chart with `contentHash || id`, so the same file always gets the same chart. Importing a file whose hash is already
  in the library: `importFile` stores nothing and resolves with a copy of the existing song + `duplicate: true`,
  `message: 'この曲はすでに入っています'`; `importWithAnalysis` validates, decodes and aligns as usual, then replaces that
  song's analysis (id, title, scores kept; becomes 'file') and resolves with `replaced: true`. Songs with `analysisSource: 'file'` are never re-analysed at `init()`;
  `reanalyze()` on them works and makes them 'device'.
- Analysis file (`js/store/analysis-file.js`, pure; `validateAnalysisFile(obj) → { ok, analysis, title, artist,
  analyzerName, audio, problems }` never throws, Japanese problems): `<name>.wfa.json`, UTF-8 JSON ≤ 5 MB,
  `{ format: 'waveforge-analysis', formatVersion: 1 (higher → rejected), title?, artist? (≤ 200 chars),
  audio: { fileName?, bytes?, duration (s, required) }, analyzer?: { name?, version?, createdAt?, notes? },
  analysis: Analysis }` (optional `confidence` 0..1 on onsets / melody notes). Times are seconds from the first
  decoded sample, sorted, within 0…duration + 1 s; beats strictly increasing, ≥ 4; onset types kick / snare / hat /
  perc; strengths / pans / confidences clamped; at most 20 000 beats, 60 000 onsets, 30 000 melody notes, 500
  sections; unknown fields ignored; missing downbeats / meter / energy / bpmConfidence get defaults.
  `tools/make-analysis-file.mjs <audio> [out]` writes one with the device analyser (the template for PC tools).
- Everything must work with the network off.

### 5.12 Built-in songs — `tools/music/`, `songs/` (Node)

Original music, composed in code, rendered by a pure-JS synth (`tools/music/`) to 48 kHz stereo WAV and
encoded with ffmpeg to Ogg Vorbis (`-c:a libvorbis -q:a 5`). For each song: `songs/<id>.ogg`,
`songs/<id>.analysis.json` — a **ground-truth `Analysis`** written from the composition itself (exact beats,
downbeats, every kick / snare / hat / perc hit with its strength and pan, the lead line as `melody` notes with
`vocal = 1` where the lead is a voice-like synth, sections with labels and energy, the measured energy curve) —
and its entry in `songs/index.json`. `node tools/music/render.mjs [id|all]` rebuilds them. `tools/music/README.md`
documents the synth and the song format so that more songs can be added by others.

Music that is a joy to play to: clear, punchy drums; a lead line worth following; real structure (intro →
verse → build → drop / chorus → break → final chorus → outro) with strong contrast between parts; 1:45–2:45
long; mastered to about −14 LUFS with true peak < −1 dB, no clipping, no DC, clean start and end (≥ 1.5 s
before the first drum hit so the first notes have time to arrive). Different genres and tempi (90–175 BPM).

### 5.13 Packaging — infra

Follow the other projects of this repository (`../spin-table`, `../star-wanderer`): `tools/bundle.mjs` exports
`bundle(srcDir, outDir, buildId)` → `{ build, files }`, copies what ships (`index.html`, `css/`,
`manifest.webmanifest`, `js/`, `songs/`, `img/`; not `dev/`, `tests/`, `tools/`, `docs/`, `node_modules/`), adds
`window.WAVEFORGE_BUILD`, fills `sw.js` (`'__BUILD__'`, `__PRECACHE__`). The service worker: page network-first,
everything else cache-first; the app shell is precached atomically, the songs one by one (a failed song must
not stop the install); old caches are removed; uploaded songs live in IndexedDB and are untouched.
`tests/offline.mjs`: bundle → serve → open → wait for the cache → go offline and stop the server → reload →
the page works and a built-in song's audio and analysis load. Register the game in the lab site like project 22
(`../site/build.mjs`, `../site/index.html` card no. 23 with `img/waveforge.jpg` from `docs/preview.jpg`,
`../.github/workflows/pages.yml` paths, a row in `../README.md`). Icons (192 / 512 / maskable / apple-touch)
drawn in code (`tools/icons.mjs`).

---------------------------------------------------------------------------------------------------------------

## 6. Debug handle

`window.WF` (set by `js/main.js`): `{ ready, state, rig, audio, library, settings, menus, session, kinematics,
errors: string[], frames, startSong({ songId, difficulty, loadout, envId, autoplay }), setAutoplay(bool) }` — tests
drive the game through it.
