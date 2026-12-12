// js/core/types.js — the shapes of the data that travels between modules (JSDoc only; nothing runs here).
// docs/DESIGN.md explains who makes and who reads each of them.
export {};

// =============================================================================================================
// Song analysis  (made by js/analysis for uploaded songs, and by tools/music for the built-in songs)
// =============================================================================================================
/**
 * @typedef {Object} Analysis
 * @property {number} version            ANALYSIS_VERSION of the analyser that made it (1)
 * @property {number} duration           seconds
 * @property {number} bpm                the main tempo
 * @property {number} bpmConfidence      0..1
 * @property {number[]} beats            time (s) of every beat, in order, covering the whole song (follows tempo drift)
 * @property {number[]} downbeats        indices into `beats` that start a bar
 * @property {number} meter              beats per bar (4, or 3)
 * @property {AnalysisOnset[]} onsets    percussive hits, in time order
 * @property {AnalysisNote[]} melody     the lead line (voice or lead instrument) as note events, in time order
 * @property {AnalysisSection[]} sections contiguous parts covering 0..duration
 * @property {{step:number, values:number[]}} energy  loudness 0..1 every `step` seconds (step ≈ 0.25)
 * @property {number[]} [beatRise]       optional (the device analyser writes it): local onset strength 0..1 at every
 *                                       quarter-beat — beatRise[4·i + q] belongs to beats[i] + q/4 of that beat (the last beat
 *                                       uses the interval before it); length 4 · beats.length. The chart generator fills sparse
 *                                       parts from it (js/analysis/confidence.js beatRiseOf, js/chart/timeline.js)
 */
/**
 * @typedef {Object} AnalysisOnset
 * @property {number} t                  seconds
 * @property {'kick'|'snare'|'hat'|'perc'} type   kick = low drum, snare = snare / clap, hat = hi-hat / cymbal / shaker, perc = other
 * @property {number} strength           0..1 (relative to the loudest hits of the same type in the song)
 * @property {number} pan                −1 (left) .. 1 (right)
 * @property {number} [confidence]       0..1 how surely this is a real event (missing = 1)
 */
/**
 * @typedef {Object} AnalysisNote
 * @property {number} t                  onset, seconds
 * @property {number} dur                seconds
 * @property {number} pitch              MIDI note number (float; 60 = middle C)
 * @property {number} strength           0..1
 * @property {number} vocal              0..1 likelihood that this is a singing voice (1 = certainly a voice)
 * @property {number} [confidence]       0..1 how surely this is a real lead note (missing = 1)
 */
/**
 * @typedef {Object} AnalysisSection
 * @property {number} t0
 * @property {number} t1
 * @property {number} energy             0..1 relative loudness / density of the part
 * @property {'intro'|'verse'|'chorus'|'bridge'|'break'|'drop'|'build'|'outro'} label
 */

// =============================================================================================================
// Chart  (made by js/chart from an Analysis, a difficulty and a loadout; read by js/game)
// =============================================================================================================
/**
 * @typedef {Object} Loadout
 * @property {'blade'|'hammer'|'gauntlet'|'blaster'|'shield'|'staff'} left
 * @property {'blade'|'hammer'|'gauntlet'|'blaster'|'shield'|'staff'} right
 */
/**
 * @typedef {Object} Chart
 * @property {number} version            1
 * @property {'easy'|'normal'|'hard'|'expert'} difficulty
 * @property {Loadout} loadout
 * @property {number} speed              approach speed of melee notes, m/s (before settings.speedScale)
 * @property {number} lead               seconds a note is visible before its hit time
 * @property {number} duration           song length, seconds
 * @property {ChartNote[]} notes         sorted by t
 * @property {ChartBead[]} beads         sorted by t
 * @property {ChartWall[]} walls         sorted by t
 * @property {ChartMine[]} mines         sorted by t
 * @property {ChartEvent[]} events       sorted by t (cues for the environment)
 * @property {{notes:number, beads:number, nps:number, peakNps:number, maxScore:number}} stats
 */
/**
 * @typedef {Object} ChartNote
 * @property {number} t                  hit time, seconds of song time
 * @property {0|1} hand                  0 = left (warm colour), 1 = right (cool colour)
 * @property {'slash'|'smash'|'punch'|'shot'|'guard'} kind   always kindForHand(loadout, hand)
 * @property {number} x                  lane column 0..3 (float allowed)
 * @property {number} y                  lane row 0..2 (float allowed)
 * @property {number} dir                DIR 0..7, or 8 = any
 * @property {number} strength           0..1 accent (bigger, brighter)
 * @property {'kick'|'snare'|'hat'|'perc'|'vocal'|'melody'|'beat'} src   what in the music this note follows
 */
/**
 * A bead is a small pearl that only has to be touched (any part of the weapon; a blaster's beam without the trigger).
 * Beads follow sustained melody / vocal notes as a flowing chain.
 * @typedef {Object} ChartBead
 * @property {number} t
 * @property {0|1} hand
 * @property {number} x                  lane column 0..3 (float)
 * @property {number} y                  lane row 0..2 (float)
 * @property {number} chain              id shared by the beads of one chain (ascending)
 */
/**
 * @typedef {Object} ChartWall
 * @property {number} t                  time its front face reaches the player (z = 0)
 * @property {number} dur                seconds it takes to pass
 * @property {'left'|'right'|'top'} type left / right: step aside; top: duck
 */
/**
 * @typedef {Object} ChartMine
 * @property {number} t
 * @property {number} x
 * @property {number} y
 */
/**
 * @typedef {Object} ChartEvent
 * @property {number} t
 * @property {'beat'|'section'|'drop'|'build'|'accent'} type
 * @property {number} [index]            beat: beat number from the start of the song
 * @property {boolean} [downbeat]        beat: first beat of a bar
 * @property {number} [energy]           section / drop / build: 0..1
 * @property {string} [label]            section: its label
 * @property {number} [strength]         accent: 0..1
 */

// =============================================================================================================
// Game session  (js/game: the logic owns these objects, the views read them)
// =============================================================================================================
/**
 * One live thing on the track. The logic creates it (event 'spawn'), moves `pos` every frame and ends it with
 * 'hit' / 'bad' / 'miss' / 'collect' (beads) / 'despawn'. Views keep their own mesh per entity id.
 * @typedef {Object} Entity
 * @property {number} id
 * @property {'note'|'bead'|'mine'|'wall'} type
 * @property {'slash'|'smash'|'punch'|'shot'|'guard'} [kind]   notes; for beads: the kind of the hand that collects them
 * @property {0|1} [hand]                notes and beads
 * @property {number} [dir]              notes: DIR 0..8
 * @property {number} t                  hit time (walls: the time the front face reaches z = 0)
 * @property {number} [dur]              walls
 * @property {'left'|'right'|'top'} [wallType]
 * @property {number} strength           0..1
 * @property {string} [src]              notes: what in the music it follows
 * @property {number} [chain]            beads
 * @property {import('three').Vector3} pos   world position of the centre (walls: centre of the front face), updated each frame
 * @property {{min: import('three').Vector3, max: import('three').Vector3}} [box]  walls: world box, updated each frame
 * @property {number} timeToHit          t − songTime, seconds (negative after the hit time)
 * @property {number} life               0 at spawn → 1 at the hit time (may exceed 1)
 * @property {number} radius             collider radius, metres
 * @property {'active'|'hit'|'bad'|'missed'|'collected'|'gone'} state
 */
/**
 * @typedef {Object} HitInfo             payload of 'hit'
 * @property {Entity} entity
 * @property {0|1} hand
 * @property {'perfect'|'great'|'good'} judgement
 * @property {number} quality            0..1
 * @property {number} timingError        seconds, negative = early
 * @property {number} points             score added (already multiplied)
 * @property {import('three').Vector3} point      world contact point
 * @property {import('three').Vector3} velocity   world velocity of the weapon at the contact (m/s)
 * @property {number} speed              |velocity|
 * @property {import('three').Vector3} [normal]   slash: unit normal of the cut plane (the plane holds the blade and its motion)
 * @property {number} combo
 * @property {number} multiplier
 */
/**
 * @typedef {Object} BadInfo             payload of 'bad' (a wrong contact: the note is destroyed and the combo breaks)
 * @property {Entity} entity
 * @property {0|1} hand
 * @property {'direction'|'speed'|'hand'|'facing'|'mine'} reason
 * @property {import('three').Vector3} point
 * @property {import('three').Vector3} velocity
 */
/**
 * @typedef {Object} ScoreState          session.score — mutated in place by the logic
 * @property {number} score
 * @property {number} maxScore           the best possible score of the whole chart
 * @property {number} maxSoFar           the best possible score of what has passed so far
 * @property {number} percent            score / maxSoFar (1 before the first note)
 * @property {string} rank               live rank by percent ('SS'..'D')
 * @property {number} combo
 * @property {number} maxCombo
 * @property {number} multiplier         1..4
 * @property {number} multiplierProgress 0..1 towards the next multiplier step (1 at ×4)
 * @property {number} energy             0..1
 * @property {{perfect:number, great:number, good:number, bad:number, miss:number}} counts
 * @property {number} beads              beads collected
 * @property {number} notesTotal
 * @property {number} notesDone          notes hit, bad or missed so far
 */
/**
 * @typedef {Object} Results             made by session.results()
 * @property {number} score
 * @property {number} maxScore
 * @property {number} percent            0..1 (of maxScore)
 * @property {string} rank               'SS'|'S'|'A'|'B'|'C'|'D'|'F'
 * @property {boolean} failed
 * @property {boolean} fullCombo
 * @property {number} maxCombo
 * @property {{perfect:number, great:number, good:number, bad:number, miss:number}} counts
 * @property {number} beads
 * @property {number} beadsTotal
 * @property {number} notesTotal
 * @property {{mean:number, std:number, early:number, late:number}} timing   seconds; early / late = share of hits (0..1)
 * @property {'easy'|'normal'|'hard'|'expert'} difficulty
 * @property {Loadout} loadout
 */

// =============================================================================================================
// Weapons in the world  (js/game/kinematics.js computes them every frame from the hand poses)
// =============================================================================================================
/**
 * @typedef {Object} WeaponState         kinematics.hands[0|1]; all vectors are world space and reused every frame
 * @property {string} weapon             weapon id
 * @property {'slash'|'smash'|'punch'|'shot'|'guard'} kind
 * @property {boolean} active            false while the controller is not tracked
 * @property {import('three').Vector3} base       slash: blade start · smash: grip · others: collider centre
 * @property {import('three').Vector3} tip        slash: blade tip · smash: head centre · punch / guard: collider centre · shot: muzzle
 * @property {import('three').Vector3} prevBase   the same points one frame ago
 * @property {import('three').Vector3} prevTip
 * @property {import('three').Vector3} velocity   smoothed velocity of `tip` (m/s)
 * @property {number} speed
 * @property {number} radius             collider radius (blade thickness, head, fist, shield disc)
 * @property {import('three').Vector3} normal     guard: outward normal of the shield face
 * @property {import('three').Vector3} rayOrigin  shot: muzzle
 * @property {import('three').Vector3} rayDir     shot: unit direction of the beam
 * @property {boolean} trigger           shot: trigger went down this frame
 */

// =============================================================================================================
// Library  (js/store)
// =============================================================================================================
/**
 * @typedef {Object} SongMeta
 * @property {string} id                 built-in: 'wf-…', uploaded: 'u-…'
 * @property {string} title
 * @property {string} artist
 * @property {'builtin'|'user'} source
 * @property {number} duration           seconds (0 until known)
 * @property {number} bpm                0 until analysed
 * @property {number} hue                0..360 colour of its card
 * @property {'ready'|'analyzing'|'error'} status
 * @property {string} [error]            message when status is 'error'
 * @property {number} addedAt            ms since epoch (built-in: their order)
 * @property {string} [env]              environment id that suits the song (built-in songs)
 * @property {string} [genre]            short label, e.g. '和風エレクトロ'
 * @property {Object<string, SongBest>} best   by difficulty id
 * @property {{melodyNotes:number, vocalRatio:number, onsets:number, alignedMs?:number}} [info]  a few numbers of the analysis
 *                                       for display; alignedMs: the constant shift (ms) applied to an analysis file's times
 * @property {'device'|'file'} [analysisSource]  uploads: analysed on this device, or taken from an analysis file (.wfa.json)
 * @property {string} [analyzerName]     analysisSource 'file': the analyzer.name written in the file
 * @property {string} [contentHash]      uploads: first 16 hex chars of the SHA-256 of the audio file (seeds the chart; finds duplicates)
 * @property {string} [fileName]         uploads: the original file name
 * @property {number} [bytes]            uploads: the original file size
 */
/**
 * @typedef {Object} SongBest
 * @property {number} score
 * @property {number} percent
 * @property {string} rank
 * @property {boolean} fullCombo
 * @property {number} maxCombo
 * @property {string} loadout            loadoutKey() used
 * @property {number} date               ms since epoch
 */

// =============================================================================================================
// Input  (js/xr/rig.js)
// =============================================================================================================
/**
 * @typedef {Object} HandInput           rig.hands[0|1]
 * @property {0|1} index
 * @property {boolean} connected         tracked this frame (or emulated)
 * @property {import('three').Object3D} grip   follows the grip space (child of rig.player) — hang weapon models here
 * @property {import('three').Object3D} aim    follows the target-ray space (child of rig.player)
 * @property {import('three').Vector3} position        world position of the grip
 * @property {import('three').Quaternion} quaternion   world orientation of the grip
 * @property {import('three').Vector3} aimPosition     world position of the aim space
 * @property {import('three').Quaternion} aimQuaternion
 * @property {number} trigger            0..1
 * @property {boolean} triggerDown       went down this frame
 * @property {boolean} triggerUp         went up this frame
 * @property {boolean} triggerHeld
 * @property {number} squeeze            0..1
 * @property {boolean} squeezeDown
 * @property {boolean} squeezeHeld
 * @property {{x:number, y:number}} stick   thumbstick, −1..1 (y: up is +1)
 * @property {boolean} stickDown         thumbstick clicked this frame
 * @property {boolean} aDown             lower face button (A / X) went down this frame
 * @property {boolean} aHeld
 * @property {boolean} bDown             upper face button (B / Y) went down this frame
 * @property {boolean} bHeld
 * @property {(intensity:number, ms:number) => void} pulse   vibrate (scaled by settings.haptics)
 */

// =============================================================================================================
// Environment  (js/env/<id>.js)
// =============================================================================================================
/**
 * @typedef {Object} EnvFrame            what an environment gets every frame
 * @property {number} time               seconds since the environment was made
 * @property {boolean} playing           a song is running (false in the lobby and while paused)
 * @property {number} songTime           seconds (0 when not playing)
 * @property {number} beat               beats since the start of the song as a float (fraction = phase in the beat); in the lobby a steady 100 BPM clock
 * @property {number} beatPulse          1 on each beat, decaying to 0 before the next (ready-made envelope)
 * @property {number} bass               0..1 live spectrum bands, smoothed
 * @property {number} mid
 * @property {number} treble
 * @property {number} level              0..1 overall loudness
 * @property {number} energy             0..1 energy of the current section of the song
 * @property {number} intensity          0..1 how well the player is doing (combo / multiplier)
 */
/**
 * @typedef {Object} EnvEvent
 * @property {'beat'|'section'|'drop'|'build'|'accent'|'hit'|'miss'|'combo'|'fail'|'clear'|'start'} type
 * @property {boolean} [downbeat]        beat
 * @property {number} [energy]           section / drop / build
 * @property {string} [label]            section
 * @property {0|1} [hand]                hit
 * @property {number} [value]            combo: the multiplier reached
 * @property {number} [strength]         accent
 */
/**
 * @typedef {Object} Environment
 * @property {import('three').Group} group    everything it draws (already built); the caller adds it to the scene
 * @property {(dt:number, frame:EnvFrame) => void} update
 * @property {(event:EnvEvent) => void} onEvent
 * @property {(palette:{left:number, right:number, accent:number}) => void} setPalette   note colours in use (for tinting reactive lights)
 * @property {() => void} dispose             free geometries, materials, textures and render targets
 */
